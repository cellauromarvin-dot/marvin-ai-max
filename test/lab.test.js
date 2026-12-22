import test from "node:test";
import assert from "node:assert/strict";
import { runLocalEvaluation } from "../lib/lab.js";

test("runs a fixed local benchmark without external calls", () => {
  const result = runLocalEvaluation();
  assert.equal(result.generatedLocally, true);
  assert.equal(result.externalCalls, 0);
  assert.equal(result.benchmarkCount, 5);
  assert.equal(result.totalChecks, 25);
});
test("detects the expected risk category in every benchmark", () => {
  const result = runLocalEvaluation();
  for (const item of result.cases) {
    const risk = item.checks.find(check => check.id === "risk");
    assert.equal(risk.passed, true, item.id + " risk not detected");
  }
});
test("all benchmark cases pass and remain advisory", () => {
  const result = runLocalEvaluation();
  assert.equal(result.failedCases, 0);
  assert.equal(result.passedCases, 5);
  assert.equal(result.passedChecks, 25);
  assert.equal(result.scorePercent, 100);
  assert.ok(result.limitations.length >= 3);
});
