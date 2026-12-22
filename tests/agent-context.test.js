import test from "node:test";
import assert from "node:assert/strict";
import { buildAgentContext } from "../api/agent-context.js";

test("limits the number of top-level context records", () => {
  const context = JSON.parse(buildAgentContext({
    projects: Array.from({ length: 20 }, (_, id) => ({ id })),
    memories: Array.from({ length: 20 }, (_, id) => ({ id })),
    recentMissions: Array.from({ length: 20 }, (_, id) => ({ id }))
  }));
  assert.equal(context.projects.length, 5);
  assert.equal(context.memories.length, 5);
  assert.equal(context.recentMissions.length, 8);
});

test("bounds large strings, arrays, objects and serialized context", () => {
  const huge = "x".repeat(100_000);
  const contextText = buildAgentContext({
    projects: [{ title: huge, values: Array.from({ length: 100 }, (_, id) => id), nested: { note: huge } }]
  });
  const context = JSON.parse(contextText);
  assert.ok(contextText.length <= 7000);
  assert.ok(context.projects[0].title.length <= 800);
  assert.ok(context.projects[0].values.length <= 8);
  assert.ok(context.projects[0].nested.note.length <= 800);
});

test("ignores unsupported values and prototype-sensitive keys", () => {
  const input = JSON.parse('{"projects":[{"safe":"yes","constructor":"bad","prototype":"bad","__proto__":"bad"}]}');
  const context = JSON.parse(buildAgentContext(input));
  assert.deepEqual(context.projects[0], { safe: "yes" });
});

test("handles absent or malformed top-level collections", () => {
  assert.deepEqual(JSON.parse(buildAgentContext({ projects: {}, memories: null })), {
    projects: [], memories: [], recentMissions: []
  });
});
