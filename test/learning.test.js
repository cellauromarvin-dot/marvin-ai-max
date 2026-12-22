import test from "node:test";
import assert from "node:assert/strict";
import { createLearningRecord, analyzeLearning, runImprovementCycle, appendLearningRecord } from "../lib/learning.js";

test("creates bounded feedback records and rejects secrets", () => {
  const record = createLearningRecord({ category: "incorrect", observation: "Réponse incorrecte", correction: "Voici la correction" });
  assert.equal(record.confirmed, false);
  assert.equal(record.status, "à analyser");
  assert.throws(() => createLearningRecord({ category: "incorrect", observation: "api_key: abc123" }), /secret/);
  assert.throws(() => createLearningRecord({ category: "unknown", observation: "test" }), /Catégorie/);
});
test("summarizes feedback without treating it as ground truth", () => {
  const records = [
    createLearningRecord({ category: "incorrect", observation: "Calcul erroné" }),
    createLearningRecord({ category: "incomplete", observation: "Réponse trop courte" }),
    createLearningRecord({ category: "useful", observation: "Bonne réponse" })
  ];
  const result = analyzeLearning(records);
  assert.equal(result.total, 3);
  assert.equal(result.unresolved, 2);
  assert.equal(result.counts.useful, 1);
});
test("runs a free local improvement cycle and returns reviewable proposals", () => {
  const result = runImprovementCycle();
  assert.equal(result.generatedLocally, true);
  assert.equal(result.externalCalls, 0);
  assert.equal(result.totalChecks, 25);
  assert.equal(result.evolution.generatedLocally, true);
  assert.equal(result.evolution.externalCalls, 0);
  assert.ok(result.evolution.candidateCount > 0);
  assert.ok(result.proposals.length >= 1);
  assert.match(result.policy, /Aucun fichier/);
});
test("keeps a bounded learning history", () => {
  const result = appendLearningRecord([{ id: "old" }, { id: "newer" }], { id: "latest" });
  assert.deepEqual(result.map(x => x.id), ["latest", "old", "newer"]);
});
