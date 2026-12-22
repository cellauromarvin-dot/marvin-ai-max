import test from "node:test";
import assert from "node:assert/strict";
import { generateEvolutionCandidates, runEvolutionGeneration, appendEvolutionRun } from "../lib/evolution.js";

test("generates a bounded, repeatable local candidate population", () => {
  const a = generateEvolutionCandidates({ generation: 3, maxCandidates: 10 });
  const b = generateEvolutionCandidates({ generation: 3, maxCandidates: 10 });
  assert.equal(a.length, 10);
  assert.deepEqual(a, b);
  assert.equal(new Set(a.map(item => item.id)).size, a.length);
});

test("evolution evaluates scenarios and reports gaps without external calls", () => {
  const result = runEvolutionGeneration({ generation: 1 });
  assert.equal(result.generatedLocally, true);
  assert.equal(result.externalCalls, 0);
  assert.equal(result.candidateCount, 24);
  assert.equal(result.passedCandidates + result.failedCandidates, 24);
  assert.ok(result.gaps.length > 0);
  assert.ok(result.proposals.length > 0);
  assert.match(result.policy, /jamais modifiées automatiquement/);
});

test("prioritizes previous weak categories while keeping bounded candidates", () => {
  const result = generateEvolutionCandidates({
    generation: 4, maxCandidates: 5, previousGaps: [{ category: "sensitive" }]
  });
  assert.equal(result.length, 5);
  assert.ok(result.every(item => item.category === "sensitive"));
});

test("keeps a bounded evolution history", () => {
  const history = appendEvolutionRun(Array.from({ length: 105 }, (_, id) => ({ id })), { id: 105 });
  assert.equal(history.length, 100);
  assert.equal(history.at(-1).id, 105);
});
