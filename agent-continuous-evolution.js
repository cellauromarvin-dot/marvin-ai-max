const MAX_HISTORY = 500;

function cleanMetrics(value = {}) {
  const keys = ["quality", "latencyMs", "memoryMb"];
  const result = {};
  for (const key of keys) {
    if (!Number.isFinite(value[key]) || value[key] < 0) {
      throw new Error("Mesure invalide : " + key + ".");
    }
    result[key] = value[key];
  }
  return result;
}

/**
 * Persistent controller for an always-on improvement process.
 * One invocation performs bounded work; callers persist the returned JSON state
 * and schedule another invocation. This avoids an infinite server process.
 * It does not create intelligence or edit/execute code by itself.
 */
export function createContinuousEvolutionState({ baseline, history = [], generation = 1 } = {}) {
  if (!Number.isSafeInteger(generation) || generation < 1) {
    throw new Error("Génération invalide.");
  }
  return {
    schemaVersion: 1,
    mode: "continuous",
    status: "active",
    generation,
    baseline: cleanMetrics(baseline),
    completedCycles: Math.max(0, history.length),
    consecutiveNoImprovement: 0,
    lastCycle: null,
    history: history.slice(-MAX_HISTORY)
  };
}

export function startEvolutionCycle(state, { cycleId, startedAt = new Date().toISOString() } = {}) {
  if (!state || state.mode !== "continuous" || state.status !== "active") {
    throw new Error("La boucle d'amélioration n'est pas active.");
  }
  if (!cycleId || typeof cycleId !== "string" || cycleId.length > 120) {
    throw new Error("Identifiant de cycle invalide.");
  }
  if (state.lastCycle?.status === "running") {
    throw new Error("Un cycle est déjà en cours.");
  }
  return {
    ...state,
    lastCycle: {
      id: cycleId,
      generation: state.generation,
      status: "running",
      startedAt
    }
  };
}

/**
 * Every finished attempt advances the generation, including failed/stagnant
 * attempts. Only measured, non-regressing improvements update the baseline.
 * A bad cycle never permanently ends continuous mode.
 */
export function finishEvolutionCycle(state, {
  cycleId,
  outcome = "no_improvement",
  metrics,
  evidenceRef = null,
  finishedAt = new Date().toISOString()
} = {}) {
  if (!state || state.status !== "active" || state.lastCycle?.status !== "running") {
    throw new Error("Aucun cycle actif à terminer.");
  }
  if (cycleId !== state.lastCycle.id) {
    throw new Error("L'identifiant ne correspond pas au cycle actif.");
  }
  if (!["improved", "no_improvement", "failed", "blocked"].includes(outcome)) {
    throw new Error("Résultat de cycle inconnu.");
  }

  let nextBaseline = state.baseline;
  let accepted = false;
  if (outcome === "improved") {
    const measured = cleanMetrics(metrics);
    const noRegression =
      measured.quality >= state.baseline.quality &&
      measured.latencyMs <= state.baseline.latencyMs &&
      measured.memoryMb <= state.baseline.memoryMb;
    const better =
      measured.quality > state.baseline.quality ||
      measured.latencyMs < state.baseline.latencyMs ||
      measured.memoryMb < state.baseline.memoryMb;
    if (noRegression && better) {
      nextBaseline = measured;
      accepted = true;
    } else {
      outcome = "blocked";
    }
  }

  const record = {
    id: cycleId,
    generation: state.generation,
    outcome,
    accepted,
    metrics: accepted ? nextBaseline : null,
    evidenceRef: typeof evidenceRef === "string" ? evidenceRef.slice(0, 1000) : null,
    startedAt: state.lastCycle.startedAt,
    finishedAt
  };
  const history = [...state.history, record].slice(-MAX_HISTORY);
  return {
    ...state,
    generation: state.generation + 1,
    baseline: nextBaseline,
    completedCycles: state.completedCycles + 1,
    consecutiveNoImprovement: accepted ? 0 : state.consecutiveNoImprovement + 1,
    lastCycle: { ...record, status: "finished" },
    history,
    status: "active",
    nextAction: accepted ? "explore_from_new_baseline" : "try_a_different_hypothesis"
  };
}

export function pauseContinuousEvolution(state, reason = "paused_by_owner") {
  if (!state || state.mode !== "continuous") throw new Error("État continu invalide.");
  return { ...state, status: "paused", pauseReason: String(reason).slice(0, 160) };
}

export function resumeContinuousEvolution(state) {
  if (!state || state.mode !== "continuous" || state.status !== "paused") {
    throw new Error("La boucle n'est pas en pause.");
  }
  return { ...state, status: "active", pauseReason: null };
}

export function summarizeContinuousEvolution(state) {
  return {
    mode: state.mode,
    status: state.status,
    generation: state.generation,
    completedCycles: state.completedCycles,
    consecutiveNoImprovement: state.consecutiveNoImprovement,
    baseline: { ...state.baseline },
    retainedHistory: state.history.length,
    historyLimit: MAX_HISTORY,
    requiresExternalScheduler: true,
    autonomousCodeWritingEnabled: false,
    automaticMergeEnabled: false
  };
}
