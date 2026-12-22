import test from "node:test";
import assert from "node:assert/strict";
import { buildRepairRequest, assessRepairCandidate } from "../lib/auto-evolution.js";

const original = {
  id: "draft-1",
  summary: "Calculateur simple",
  files: [
    { path: "lib/calc.js", content: "export function add(a,b){return a+b}" },
    { path: "test/calc.test.js", content: "import test from 'node:test';" }
  ],
  review: { status: "review", findings: [{ severity: "review", path: "lib/calc.js", message: "Vérifier les entrées." }] }
};

test("builds a bounded repair request from draft, findings and failures", () => {
  const request = buildRepairRequest({ draft: original, testFailures: ["Expected 4, got 3"] });
  assert.equal(request.bounded, true);
  assert.ok(request.contextChars <= 4500);
  assert.match(request.context, /Expected 4/);
  assert.match(request.goal, /correction minimale/);
  assert.throws(() => buildRepairRequest({ draft: {} }), /invalide/);
});

test("assesses a repaired candidate without claiming execution", () => {
  const candidate = {
    summary: "Correction du calculateur",
    files: [
      { path: "lib/calc.js", content: "export function add(a, b) { return Number(a) + Number(b); }" },
      { path: "test/calc.test.js", content: "import test from 'node:test';\ntest('adds',()=>{});" }
    ]
  };
  const result = assessRepairCandidate({ original, candidate });
  assert.deepEqual(result.changedFiles, ["lib/calc.js", "test/calc.test.js"]);
  assert.equal(result.executed, false);
  assert.equal(result.testsPassed, false);
  assert.equal(result.requiresHumanReview, true);
});

test("blocks a candidate with a dangerous static pattern", () => {
  const candidate = {
    files: [
      { path: "lib/calc.js", content: "export const run = () => eval('1+1');" },
      { path: "test/calc.test.js", content: "import test from 'node:test';" }
    ]
  };
  const result = assessRepairCandidate({ original, candidate });
  assert.equal(result.status, "blocked");
  assert.equal(result.eligibleForCi, false);
});
