import test from "node:test";
import assert from "node:assert/strict";
import { createEvolutionState } from "../agent-evolution-engine.js";
import {
  evaluateIndependentReviewGate,
  recordIndependentlyReviewedCandidate,
  REQUIRED_INDEPENDENT_REVIEW_COUNT
} from "../agent-independent-review.js";

const sha = "abcdef1234567";
const baseline = { quality: 80, latencyMs: 1000, memoryMb: 200 };
const base = {
  id: "candidate-1",
  generation: 1,
  proposerAgentId: "ingenieur",
  commitSha: sha,
  summary: "Amélioration mesurée de la fiabilité et de la performance",
  metrics: { quality: 82, latencyMs: 900, memoryMb: 190 },
  evidence: {
    provider: "github-actions",
    status: "success",
    headSha: sha,
    testCount: 12,
    workflowRunUrl: "https://github.com/example/repo/actions/runs/12345"
  },
  reviews: [
    { reviewerAgentId: "scientifique", commitSha: sha, decision: "approve", rationale: "Les résultats et les hypothèses sont explicités et reproductibles." },
    { reviewerAgentId: "fiabilite", commitSha: sha, decision: "approve", rationale: "Aucun risque bloquant identifié dans le périmètre examiné." }
  ]
};
const state = () => createEvolutionState({ baseline });

test("requires two independent reviewers", () => {
  assert.equal(REQUIRED_INDEPENDENT_REVIEW_COUNT, 2);
  const result = evaluateIndependentReviewGate(state(), { ...base, reviews: [base.reviews[0]] });
  assert.equal(result.eligibleForHumanReview, false);
  assert.ok(result.issues.some(issue => issue.code === "insufficient_independent_reviews"));
});

test("rejects self-review and duplicate reviewers", () => {
  const self = { ...base, reviews: [
    { ...base.reviews[0], reviewerAgentId: "ingenieur" },
    base.reviews[1]
  ] };
  assert.ok(evaluateIndependentReviewGate(state(), self).issues.some(issue => issue.code === "self_review"));
  const duplicate = { ...base, reviews: [base.reviews[0], { ...base.reviews[1], reviewerAgentId: "scientifique" }] };
  assert.ok(evaluateIndependentReviewGate(state(), duplicate).issues.some(issue => issue.code === "duplicate_reviewer"));
});

test("requires each review to reference the exact candidate commit", () => {
  const result = evaluateIndependentReviewGate(state(), {
    ...base,
    reviews: [base.reviews[0], { ...base.reviews[1], commitSha: "fffffff" }]
  });
  assert.ok(result.issues.some(issue => issue.code === "review_sha_mismatch"));
});

test("requires explicit approval and a meaningful rationale", () => {
  const rejected = { ...base, reviews: [base.reviews[0], { ...base.reviews[1], decision: "reject" }] };
  assert.ok(evaluateIndependentReviewGate(state(), rejected).issues.some(issue => issue.code === "review_rejected"));
  const weak = { ...base, reviews: [base.reviews[0], { ...base.reviews[1], rationale: "ok" }] };
  assert.ok(evaluateIndependentReviewGate(state(), weak).issues.some(issue => issue.code === "missing_review_rationale"));
});

test("also enforces the evolution engine CI and non-regression checks", () => {
  const failedCi = { ...base, evidence: { ...base.evidence, status: "failure" } };
  assert.ok(evaluateIndependentReviewGate(state(), failedCi).issues.some(issue => issue.code === "engine_tests_not_passed"));
  const regression = { ...base, metrics: { quality: 79, latencyMs: 900, memoryMb: 190 } };
  assert.ok(evaluateIndependentReviewGate(state(), regression).issues.some(issue => issue.code === "engine_quality_regression"));
});

test("allows a fully reviewed candidate into the ledger but never marks it human-approved", () => {
  const result = recordIndependentlyReviewedCandidate(state(), base);
  assert.equal(result.recorded, true);
  assert.equal(result.state.candidates.length, 1);
  assert.equal(result.gate.eligibleForHumanReview, true);
  assert.equal(result.gate.humanApprovalRequired, true);
  assert.equal(result.gate.automaticMergeEnabled, false);
});

test("does not record a candidate with incomplete independent review", () => {
  const result = recordIndependentlyReviewedCandidate(state(), { ...base, reviews: [] });
  assert.equal(result.recorded, false);
  assert.equal(result.state.candidates.length, 0);
});

test("does not treat a review from an unknown agent as independent evidence", () => {
  const result = evaluateIndependentReviewGate(state(), {
    ...base,
    reviews: [base.reviews[0], { ...base.reviews[1], reviewerAgentId: "unknown-agent" }]
  });
  assert.ok(result.issues.some(issue => issue.code === "unknown_reviewer"));
});
