import test from "node:test";
import assert from "node:assert/strict";
import { rankAgentMemories } from "../agent-memory.js";

const memory = (agentId, knowledge, date = "") => ({
  agentId, agentName: agentId, knowledge, date
});

test("a relevant older memory outranks unrelated recent memories", () => {
  const recent = memory("explorateur", "La couleur du bouton est bleue", "2026-12-24");
  const relevant = memory("ingenieur", "Le classement des mémoires par pertinence améliore la recherche", "2026-12-01");
  assert.deepEqual(rankAgentMemories([relevant, recent], "recherche classement pertinence", { limit: 2 }), [relevant, recent]);
});

test("shared selection limits each agent while preserving diversity", () => {
  const records = [
    memory("a", "mémoire pertinente alpha"),
    memory("a", "mémoire pertinente beta"),
    memory("a", "mémoire pertinente gamma"),
    memory("a", "mémoire pertinente delta"),
    memory("a", "mémoire pertinente epsilon"),
    memory("b", "mémoire pertinente zeta"),
    memory("c", "mémoire pertinente eta")
  ];
  const result = rankAgentMemories(records, "mémoire pertinente", { limit: 6, maxPerAgent: 2 });
  assert.equal(result.length, 4);
  assert.equal(result.filter(item => item.agentId === "a").length, 2);
  assert.ok(result.some(item => item.agentId === "b"));
  assert.ok(result.some(item => item.agentId === "c"));
});

test("equal relevance uses the recorded date before input order", () => {
  const older = memory("a", "même sujet pertinent", "2026-12-01T10:00:00.000Z");
  const newer = memory("b", "même sujet pertinent", "2026-12-20T10:00:00.000Z");
  assert.deepEqual(rankAgentMemories([older, newer], "sujet pertinent", { limit: 2 }), [newer, older]);
});

test("personal selection can be restricted to one agent", () => {
  const own = memory("scientifique", "vérifier les sources et les preuves");
  const other = memory("architecte", "concevoir une architecture modulaire");
  assert.deepEqual(rankAgentMemories([other, own], "sources preuves", { agentId: "scientifique", limit: 4 }), [own]);
});

test("empty or malformed entries are ignored and inputs are not mutated", () => {
  const valid = memory("a", "mémoire fiable");
  const input = [null, {}, memory("b", "   "), valid];
  const before = input.slice();
  assert.deepEqual(rankAgentMemories(input, "fiable"), [valid]);
  assert.deepEqual(input, before);
});

test("results are deterministic and fall back to newest when there is no query", () => {
  const first = memory("a", "première information");
  const second = memory("b", "deuxième information");
  assert.deepEqual(rankAgentMemories([first, second], ""), [second, first]);
  assert.deepEqual(rankAgentMemories([first, second], ""), [second, first]);
});

test("human-rejected knowledge is excluded and verified knowledge gets priority", () => {
  const rejected = { ...memory("a", "source pertinente"), verification: { status: "human_rejected" } };
  const unverified = memory("b", "mémoire pertinente");
  const verified = { ...memory("c", "mémoire pertinente"), verification: { status: "human_verified" } };
  const result = rankAgentMemories([verified, unverified, rejected], "mémoire pertinente source", { limit: 3 });
  assert.deepEqual(result, [verified, unverified]);
});
