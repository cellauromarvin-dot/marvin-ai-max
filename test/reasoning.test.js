import test from "node:test";
import assert from "node:assert/strict";
import { createPlan } from "../lib/reasoning.js";

test("rejects an empty goal", () => {
  assert.throws(() => createPlan({ goal: " " }), /objectif/i);
});
test("creates a local plan without external calls", () => {
  const plan = createPlan({ goal: "Organiser le lancement", context: "Lister les tâches\nPréparer le test" });
  assert.equal(plan.generatedLocally, true);
  assert.equal(plan.externalCalls, 0);
  assert.ok(plan.steps.length >= 4);
  assert.ok(plan.steps.every(step => step.status === "À faire" && step.acceptance));
});
test("flags financial and irreversible risks", () => {
  const plan = createPlan({ goal: "Acheter un abonnement puis supprimer les anciennes données" });
  assert.ok(plan.risks.some(x => /financier/i.test(x)));
  assert.ok(plan.risks.some(x => /irréversible/i.test(x)));
});
test("caps the number of steps and normalizes maxSteps", () => {
  assert.equal(createPlan({ goal: "Projet", maxSteps: 99 }).steps.length, 12);
  assert.equal(createPlan({ goal: "Projet", maxSteps: 2 }).steps.length, 2);
});
test("marks missing context as an assumption", () => {
  const plan = createPlan({ goal: "Préparer un projet" });
  assert.ok(plan.assumptions.some(x => /aucun contexte/i.test(x)));
  assert.ok(plan.limitations.length >= 2);
});
