const MAX_GENERATIONS = 50;
const MAX_CANDIDATES_PER_GENERATION = 100;
const MAX_SUMMARY_LENGTH = 500;

function finiteNumber(value, name, minimum = 0) {
  if (!Number.isFinite(value) || value < minimum) {
    throw new Error("Mesure invalide : " + name + ".");
  }
  return value;
}

function cleanBaseline(value = {}) {
  return {
    quality: finiteNumber(value.quality, "quality"),
    latencyMs: finiteNumber(value.latencyMs, "latencyMs", 1),
    memoryMb: finiteNumber(value.memoryMb, "memoryMb", 1)
  };
}

function isGitHubActionsRunUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" &&
      url.hostname === "github.com" &&
      /^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/actions\/runs\/\d+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

function validSha(value) {
  return typeof value === "string" && /^[a-f0-9]{7,40}$/i.test(value);
}

/**
 * Create a bounded evolution ledger. It stores measurements and references only;
 * it never executes candidate code, edits repository files, or merges changes.
 */
export function createEvolutionState({
  baseline,
  maxGenerations = 10,
  maxCandidatesPerGeneration = 20
} = {}) {
  const generationLimit = Math.min(MAX_GENERATIONS, Math.max(1, Math.floor(maxGenerations)));
  const candidateLimit = Math.min(MAX_CANDIDATES_PER_GENERATION, Math.max(1, Math.floor(maxCandidatesPerGeneration)));
  if (!Number.isFinite(generationLimit) || !Number.isFinite(candidateLimit)) {
    throw new Error("Limites d'évolution invalides.");
  }
  return {
    schemaVersion: 1,
    generation: 1,
    maxGenerations: generationLimit,
    maxCandidatesPerGeneration: candidateLimit,
    baseline: cleanBaseline(baseline),
    candidates: [],
    history: [],
    status: "running"
  };
}

/**
 * A candidate is eligible only when its test evidence refers to the exact
 * candidate commit and reports a successful GitHub Actions run. The caller
 * must obtain that evidence from GitHub; strings supplied by a model are not proof.
 *
 * The gate uses Pareto-style no-regression bounds: quality cannot decrease,
 * latency and memory cannot increase, and at least one measure must improve.
 */
export function evaluateEvolutionCandidate(state, candidate = {}) {
  const issues = [];
  const baseline = cleanBaseline(state?.baseline);
  const metrics = cleanBaseline(candidate.metrics);
  const evidence = candidate.evidence || {};
  const add = (code, detail) => issues.push({ code, detail });

  if (state?.status !== "running") add("session_not_running", "La session d'évolution n'est pas active.");
  if (!candidate.id || typeof candidate.id !== "string" || candidate.id.length > 100)
    add("invalid_candidate_id", "Identifiant de candidat absent ou trop long.");
  if (state?.candidates?.some(item => item.id === candidate.id))
    add("duplicate_candidate_id", "Cet identifiant de candidat existe déjà dans cette génération.");
  if (candidate.generation !== state?.generation)
    add("generation_mismatch", "Le candidat ne correspond pas à la génération active.");
  if (!validSha(candidate.commitSha)) add("invalid_commit_sha", "SHA Git du candidat invalide.");
  if (!isGitHubActionsRunUrl(evidence.workflowRunUrl))
    add("invalid_workflow_evidence", "Lien vers une exécution GitHub Actions valide obligatoire.");
  if (evidence.provider !== "github-actions" || evidence.status !== "success")
    add("tests_not_passed", "Les tests GitHub Actions doivent être terminés avec succès.");
  if (!validSha(evidence.headSha) || evidence.headSha !== candidate.commitSha)
    add("tested_sha_mismatch", "Les tests ne correspondent pas exactement au commit candidat.");
  if (!Number.isSafeInteger(evidence.testCount) || evidence.testCount < 1)
    add("missing_test_count", "Le nombre de tests réussis doit être renseigné.");
  if (typeof candidate.summary !== "string" || !candidate.summary.trim() || candidate.summary.length > MAX_SUMMARY_LENGTH)
    add("invalid_summary", "Résumé du changement absent ou trop long.");

  const qualityOk = metrics.quality >= baseline.quality;
  const latencyOk = metrics.latencyMs <= baseline.latencyMs;
  const memoryOk = metrics.memoryMb <= baseline.memoryMb;
  const improved = metrics.quality > baseline.quality ||
    metrics.latencyMs < baseline.latencyMs ||
    metrics.memoryMb < baseline.memoryMb;
  if (!qualityOk) add("quality_regression", "La qualité mesurée ne peut pas diminuer.");
  if (!latencyOk) add("latency_regression", "La latence ne peut pas augmenter.");
  if (!memoryOk) add("memory_regression", "La mémoire utilisée ne peut pas augmenter.");
  if (!improved) add("no_measured_improvement", "Aucune amélioration mesurée par rapport à la référence.");

  return {
    eligible: issues.length === 0,
    issues,
    metrics,
    baseline,
    improvement: {
      qualityPoints: metrics.quality - baseline.quality,
      latencyMsSaved: baseline.latencyMs - metrics.latencyMs,
      memoryMbSaved: baseline.memoryMb - metrics.memoryMb
    }
  };
}

export function recordEvolutionCandidate(state, candidate = {}) {
  if (!state || !Array.isArray(state.candidates)) throw new Error("État d'évolution invalide.");
  if (state.candidates.length >= state.maxCandidatesPerGeneration)
    throw new Error("Limite de candidats atteinte pour cette génération.");
  const evaluation = evaluateEvolutionCandidate(state, candidate);
  const record = {
    id: String(candidate.id || ""),
    generation: candidate.generation,
    commitSha: String(candidate.commitSha || ""),
    summary: String(candidate.summary || "").slice(0, MAX_SUMMARY_LENGTH),
    metrics: evaluation.metrics,
    evidence: {
      provider: String(candidate.evidence?.provider || ""),
      status: String(candidate.evidence?.status || ""),
      headSha: String(candidate.evidence?.headSha || ""),
      testCount: candidate.evidence?.testCount,
      workflowRunUrl: String(candidate.evidence?.workflowRunUrl || "")
    },
    eligible: evaluation.eligible,
    issues: evaluation.issues
  };
  return {
    ...state,
    candidates: [...state.candidates, record]
  };
}

/** Choose deterministically: highest quality, then lowest latency, then memory, then id. */
export function selectEvolutionChampion(state) {
  const eligible = (state?.candidates || []).filter(candidate => candidate.eligible);
  eligible.sort((a, b) =>
    b.metrics.quality - a.metrics.quality ||
    a.metrics.latencyMs - b.metrics.latencyMs ||
    a.metrics.memoryMb - b.metrics.memoryMb ||
    a.id.localeCompare(b.id)
  );
  return eligible[0] || null;
}

/**
 * Advance only with an eligible, measured champion. The next generation starts
 * from that champion's metrics; no candidate code is executed or merged here.
 */
export function advanceEvolutionGeneration(state) {
  if (!state || state.status !== "running") throw new Error("Session d'évolution inactive.");
  const champion = selectEvolutionChampion(state);
  if (!champion) {
    return { ...state, status: "stalled", stopReason: "no_verified_improvement" };
  }
  const historyEntry = {
    generation: state.generation,
    championId: champion.id,
    commitSha: champion.commitSha,
    metrics: { ...champion.metrics },
    evidence: { ...champion.evidence }
  };
  const history = [...state.history, historyEntry];
  if (state.generation >= state.maxGenerations) {
    return { ...state, history, status: "completed", stopReason: "generation_limit_reached" };
  }
  return {
    ...state,
    generation: state.generation + 1,
    baseline: { ...champion.metrics },
    candidates: [],
    history,
    status: "running"
  };
}

export function summarizeEvolutionState(state) {
  return {
    generation: state.generation,
    maxGenerations: state.maxGenerations,
    status: state.status,
    baseline: { ...state.baseline },
    candidateCount: state.candidates.length,
    eligibleCandidateCount: state.candidates.filter(item => item.eligible).length,
    championId: selectEvolutionChampion(state)?.id || null,
    completedGenerations: state.history.length,
    codeExecutionEnabled: false,
    automaticMergeEnabled: false
  };
}
