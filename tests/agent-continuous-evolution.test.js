import test from "node:test";
import assert from "node:assert/strict";
import {
  createContinuousEvolutionState,
  startEvolutionCycle,
  finishEvolutionCycle,
  pauseContinuousEvolution,
  resumeContinuousEvolution,
  summarizeContinuousEvolution
} from "../agent-continuous-evolution.js";

const baseline = { quality: 70, latencyMs: 1200, memoryMb: 220 };
const start = () => createContinuousEvolutionState({ baseline });
const run = (state, id, result) =>
  finishEvolutionCycle(startEvolutionCycle(state, { cycleId: id }), { cycleId: id, ...result });

test("keeps running after a stagnant or failed cycle", () => {
  let state = run(start(), "c1", { outcome: "no_improvement" });
  assert.equal(state.status, "active");
  assert.equal(state.generation, 2);
  state = run(state, "c2", { outcome: "failed" });
  assert.equal(state.status, "active");
  assert.equal(state.generation, 3);
  assert.equal(state.consecutiveNoImprovement, 2);
});

test("accepts only measured improvements without regression", () => {
  const state = run(start(), "c1", {
    outcome: "improved",
    metrics: { quality: 72, latencyMs: 1100, memoryMb: 210 },
    evidenceRef: "https://github.com/example/repo/actions/runs/123"
  });
  assert.deepEqual(state.baseline, { quality: 72, latencyMs: 1100, memoryMb: 210 });
  assert.equal(state.lastCycle.accepted, true);
  assert.equal(state.consecutiveNoImprovement, 0);
});

test("blocks a claimed improvement that regresses a metric and continues", () => {
  const state = run(start(), "c1", {
    outcome: "improved",
    metrics: { quality: 75, latencyMs: 1300, memoryMb: 210 }
  });
  assert.equal(state.lastCycle.outcome, "blocked");
  assert.deepEqual(state.baseline, baseline);
  assert.equal(state.status, "active");
});

test("requires matching active cycle id and prevents overlapping cycles", () => {
  const active = startEvolutionCycle(start(), { cycleId: "c1" });
  assert.throws(() => startEvolutionCycle(active, { cycleId: "c2" }), /déjà en cours/);
  assert.throws(() => finishEvolutionCycle(active, { cycleId: "wrong" }), /ne correspond pas/);
});

test("pause and resume are explicit and serializable", () => {
  const paused = pauseContinuousEvolution(start(), "maintenance");
  assert.equal(paused.status, "paused");
  assert.equal(resumeContinuousEvolution(paused).status, "active");
  assert.throws(() => startEvolutionCycle(paused, { cycleId: "blocked" }), /pas active/);
});

test("retains a bounded history without stopping generation progression", () => {
  let state = createContinuousEvolutionState({ baseline, generation: 1 });
  for (let i = 0; i < 510; i += 1) {
    state = run(state, "cycle-" + i, { outcome: "no_improvement" });
  }
  assert.equal(state.generation, 511);
  assert.equal(state.completedCycles, 510);
  assert.equal(state.history.length, 500);
  assert.equal(summarizeContinuousEvolution(state).requiresExternalScheduler, true);
});
