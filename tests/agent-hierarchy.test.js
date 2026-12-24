import test from "node:test";
import assert from "node:assert/strict";
import { createVirtualExpertRegistry, buildDelegationPlan } from "../agent-hierarchy.js";

test("creates exactly 1000 stable virtual expert profiles across six super-agents", () => {
  const registry = createVirtualExpertRegistry();
  assert.equal(registry.length, 1000);
  assert.equal(new Set(registry.map(item => item.id)).size, 1000);
  assert.deepEqual([...new Set(registry.map(item => item.superAgentId))].sort(),
    ["architecte", "contradicteur", "explorateur", "fiabilite", "ingenieur", "scientifique"].sort());
});

test("delegation plan selects a bounded group for each super-agent", () => {
  const plan = buildDelegationPlan("sécurité programmation tests", { perAgent: 3 });
  assert.equal(plan.registrySize, 1000);
  assert.equal(plan.groups.length, 6);
  assert.equal(plan.totalSelected, 18);
  assert.ok(plan.groups.every(group => group.experts.length === 3));
  assert.ok(plan.groups.every(group => group.experts.every(expert => expert.superAgentId === group.superAgentId)));
});

test("delegation is deterministic and respects selection limits", () => {
  const first = buildDelegationPlan("analyse scientifique", { perAgent: 2 });
  const second = buildDelegationPlan("analyse scientifique", { perAgent: 2 });
  assert.deepEqual(first, second);
  assert.equal(buildDelegationPlan("test", { perAgent: 99 }).groups[0].experts.length, 12);
});
