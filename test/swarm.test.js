import test from "node:test";
import assert from "node:assert/strict";
import { runLocalSwarm } from "../lib/swarm.js";

test("requires a goal", () => {
  assert.throws(() => runLocalSwarm({ goal: "" }), /objectif/i);
});
test("runs five distinct local roles without external calls", () => {
  const result = runLocalSwarm({ goal: "Préparer le lancement du site", context: "Tester la version mobile" });
  assert.equal(result.generatedLocally, true);
  assert.equal(result.externalCalls, 0);
  assert.equal(result.agents.length, 5);
  assert.equal(new Set(result.agents.map(agent => agent.id)).size, 5);
  assert.ok(result.plan.steps.length > 0);
});
test("detects cost and sensitive-data concerns", () => {
  const result = runLocalSwarm({ goal: "Acheter un service API avec un token privé" });
  assert.ok(result.agents.find(agent => agent.id === "budget").findings.some(x => /coût|tarif/i.test(x)));
  assert.ok(result.agents.find(agent => agent.id === "security").findings.some(x => /token/i.test(x)));
});
test("limits the number of roles", () => {
  assert.equal(runLocalSwarm({ goal: "Projet", maxAgents: 99 }).agents.length, 5);
  assert.equal(runLocalSwarm({ goal: "Projet", maxAgents: 2 }).agents.length, 2);
});
test("keeps decisions advisory and lists limitations", () => {
  const result = runLocalSwarm({ goal: "Organiser un projet" });
  assert.match(result.decision, /aucune tâche/i);
  assert.ok(result.limitations.length >= 3);
});
