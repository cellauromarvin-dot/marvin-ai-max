import {
  evaluateEvolutionCandidate,
  recordEvolutionCandidate
} from "./agent-evolution-engine.js";

const REVIEWER_IDS = new Set([
  "explorateur", "architecte", "scientifique",
  "ingenieur", "contradicteur", "fiabilite"
]);

function validSha(value) {
  return typeof value === "string" && /^[a-f0-9]{7,40}$/i.test(value);
}

/**
 * Independent-review gate for an evolution candidate.
 * Review records must be supplied by a trusted caller after collecting actual
 * agent decisions. This module validates their structure and exact commit binding;
 * it does not authenticate a model identity or fetch GitHub evidence itself.
 */
export function evaluateIndependentReviewGate(state, candidate = {}) {
  const issues = [];
  const add = (code, detail) => issues.push({ code, detail });
  const sha = candidate.commitSha;
  const reviews = Array.isArray(candidate.reviews) ? candidate.reviews : [];
  const proposer = String(candidate.proposerAgentId || "");

  if (!REVIEWER_IDS.has(proposer)) add("invalid_proposer", "L'agent proposant le candidat doit être l'un des six agents.");
  if (!validSha(sha)) add("invalid_commit_sha", "SHA du commit candidat invalide.");

  const seen = new Set();
  const validReviews = [];
  for (const review of reviews) {
    const reviewer = String(review?.reviewerAgentId || "");
    if (!REVIEWER_IDS.has(reviewer)) {
      add("unknown_reviewer", "Une revue provient d'un agent inconnu.");
      continue;
    }
    if (reviewer === proposer) {
      add("self_review", "L'agent auteur ne peut pas valider son propre candidat.");
      continue;
    }
    if (seen.has(reviewer)) {
      add("duplicate_reviewer", "Un même agent ne peut compter qu'une seule fois.");
      continue;
    }
    seen.add(reviewer);
    if (review?.commitSha !== sha || !validSha(review?.commitSha)) {
      add("review_sha_mismatch", "Chaque revue doit porter sur le SHA exact du candidat.");
      continue;
    }
    if (review?.decision !== "approve" && review?.decision !== "reject") {
      add("invalid_review_decision", "Chaque revue doit être une approbation ou un rejet explicite.");
      continue;
    }
    if (typeof review?.rationale !== "string" || review.rationale.trim().length < 20 || review.rationale.length > 1200) {
      add("missing_review_rationale", "Chaque revue doit contenir une justification de 20 à 1200 caractères.");
      continue;
    }
    validReviews.push({
      reviewerAgentId: reviewer,
      commitSha: review.commitSha,
      decision: review.decision,
      rationale: review.rationale.trim()
    });
  }

  if (validReviews.length < 2)
    add("insufficient_independent_reviews", "Deux revues indépendantes et valides sont obligatoires.");
  if (validReviews.some(review => review.decision === "reject"))
    add("review_rejected", "Au moins un relecteur indépendant a rejeté le candidat.");

  const uniqueReviewers = new Set(validReviews.map(review => review.reviewerAgentId));
  if (uniqueReviewers.size !== validReviews.length)
    add("duplicate_reviewer", "Les relecteurs doivent être distincts.");

  const engineCandidate = {
    ...candidate,
    evidence: candidate.evidence,
    summary: candidate.summary,
    metrics: candidate.metrics
  };
  const engineResult = evaluateEvolutionCandidate(state, engineCandidate);
  for (const issue of engineResult.issues) {
    issues.push({ code: "engine_" + issue.code, detail: issue.detail });
  }

  return {
    eligibleForHumanReview: issues.length === 0,
    issues,
    reviewCount: validReviews.length,
    reviewerIds: validReviews.map(review => review.reviewerAgentId),
    reviews: validReviews,
    metrics: engineResult.metrics,
    improvement: engineResult.improvement,
    humanApprovalRequired: true,
    automaticMergeEnabled: false
  };
}

/**
 * Record a candidate only after two independent reviews and the evolution
 * engine's measured CI/quality gate both pass. This is still not human approval.
 */
export function recordIndependentlyReviewedCandidate(state, candidate = {}) {
  const gate = evaluateIndependentReviewGate(state, candidate);
  if (!gate.eligibleForHumanReview) {
    return { state, gate, recorded: false };
  }
  const nextState = recordEvolutionCandidate(state, candidate);
  return { state: nextState, gate, recorded: true };
}

export const REQUIRED_INDEPENDENT_REVIEW_COUNT = 2;
