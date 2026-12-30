import test from "node:test";
import assert from "node:assert/strict";
import {
  createEvolutionState,
  evaluateEvolutionCandidate,
  recordEvolutionCandidate,
  selectEvolutionChampion,
  advanceEvolutionGeneration,
  summarizeEvolutionState
} from "../agent-evolution-engine.js";

const baseline = { quality: 80, latencyMs: 1000, memoryMb: 200 };
const candidate = (overrides = {}) => ({
  id: "candidate-a",
  generation: 1,
  commitSha: "abcdef1234567",
  summary: "Optimisation mesurée",
  metrics: { quality: 82, latencyMs: 900, memoryMb: 190 },
  evidence: {
    provider: "github-actions",
    status: "success",
    headSha: "abcdef1234567",
    testCount: 42,
    workflowRunUrl: "https://github.com/example/marvin/actions/runs/12345"
  },
  ...overrides
});

test("creates a bounded session with a validated baseline", () => {
  const state = createEvolutionState({ baseline, maxGenerations: 500, maxCandidatesPerGeneration: 500 });
  assert.equal(state.maxGenerations, 50);
  assert.equal(state.maxCandidatesPerGeneration, 100);
  assert.equal(state.status, "running");
});

test("rejects invalid baseline metrics", () => {
  assert.throws(() => createEvolutionState({ baseline: { ...baseline, latencyMs: 0 } }));
});

test("accepts only measured candidates whose exact commit passed CI", () => {
  const state = createEvolutionState({ baseline });
  assert.equal(evaluateEvolutionCandidate(state, candidate()).eligible, true);
  const mismatch = candidate({ evidence: { ...candidate().evidence, headSha: "fffffff" } });
  assert.ok(evaluateEvolutionCandidate(state, mismatch).issues.some(issue => issue.code === "tested_sha_mismatch"));
});

test("rejects candidates with failed CI, malformed links, or missing tests", () => {
  const state = createEvolutionState({ baseline });
  const failed = candidate({ evidence: { ...candidate().evidence, status: "failure" } });
  assert.equal(evaluateEvolutionCandidate(state, failed).eligible, false);
  const noTests = candidate({ evidence: { ...candidate().evidence, testCount: 0 } });
  assert.equal(evaluateEvolutionCandidate(state, noTests).eligible, false);
  const badUrl = candidate({ evidence: { ...candidate().evidence, workflowRunUrl: "https://evil.example/run" } });
  assert.equal(evaluateEvolutionCandidate(state, badUrl).eligible, false);
});

test("rejects any quality, latency, or memory regression", () => {
  const state = createEvolutionState({ baseline });
  assert.ok(evaluateEvolutionCandidate(state, candidate({
    metrics: { quality: 79, latencyMs: 800, memoryMb: 180 }
  })).issues.some(issue => issue.code === "quality_regression"));
  assert.ok(evaluateEvolutionCandidate(state, candidate({
    metrics: { quality: 82, latencyMs: 1100, memoryMb: 180 }
  })).issues.some(issue => issue.code === "latency_regression"));
  assert.ok(evaluateEvolutionCandidate(state, candidate({
    metrics: { quality: 82, latencyMs: 900, memoryMb: 220 }
  })).issues.some(issue => issue.code === "memory_regression"));
});

test("requires a real measured improvement", () => {
  const state = createEvolutionState({ baseline });
  const same = candidate({ metrics: { ...baseline } });
  assert.ok(evaluateEvolutionCandidate(state, same).issues.some(issue => issue.code === "no_measured_improvement"));
});

test("records candidates without executing or merging their code", () => {
  const state = recordEvolutionCandidate(createEvolutionState({ baseline }), candidate());
  assert.equal(state.candidates[0].eligible, true);
  assert.equal(summarizeEvolutionState(state).codeExecutionEnabled, false);
  assert.equal(summarizeEvolutionState(state).automaticMergeEnabled, false);
});

test("selects the best eligible candidate deterministically", () => {
  let state = createEvolutionState({ baseline });
  state = recordEvolutionCandidate(state, candidate({ id: "slower", metrics: { quality: 82, latencyMs: 950, memoryMb: 195 } }));
  state = recordEvolutionCandidate(state, candidate({ id: "faster", metrics: { quality: 82, latencyMs: 850, memoryMb: 195 } }));
  assert.equal(selectEvolutionChampion(state).id, "faster");
});

test("advances from a tested champion and stops when no eligible candidate exists", () => {
  let state = createEvolutionState({ baseline, maxGenerations: 2 });
  state = recordEvolutionCandidate(state, candidate());
  state = advanceEvolutionGeneration(state);
  assert.equal(state.generation, 2);
  assert.deepEqual(state.baseline, candidate().metrics);
  assert.equal(state.candidates.length, 0);
  state = advanceEvolutionGeneration(state);
  assert.equal(state.status, "stalled");
});

test("stops at the configured generation limit after preserving the champion", () => {
  let state = createEvolutionState({ baseline, maxGenerations: 1 });
  state = recordEvolutionCandidate(state, candidate());
  state = advanceEvolutionGeneration(state);
  assert.equal(state.status, "completed");
  assert.equal(state.history.length, 1);
});

test("enforces the per-generation candidate limit", () => {
  let state = createEvolutionState({ baseline, maxCandidatesPerGeneration: 1 });
  state = recordEvolutionCandidate(state, candidate());
  assert.throws(() => recordEvolutionCandidate(state, candidate({ id: "candidate-b" })));
});
