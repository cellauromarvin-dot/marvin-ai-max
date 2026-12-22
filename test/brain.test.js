import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryRecord, normalizeText, tokenize, searchMemory } from "../lib/brain.js";

test("normalization removes accents and punctuation", () => {
  assert.equal(normalizeText("Chauffage à Grenoble !"), "chauffage a grenoble");
  assert.deepEqual(tokenize("Le chauffage à Grenoble"), ["chauffage", "grenoble"]);
});

test("new memories carry provenance and confidence metadata", () => {
  const item = createMemoryRecord({
    title: "Mon activité",
    body: "Je travaille dans le chauffage.",
    category: "Travail",
    source: "manual",
    confidence: "user-confirmed",
    tags: ["chauffage", "Grenoble", "chauffage"]
  }, "2026-12-22T10:00:00.000Z", "memory-1");

  assert.equal(item.id, "memory-1");
  assert.equal(item.date, "2026-12-22T10:00:00.000Z");
  assert.equal(item.updatedAt, item.date);
  assert.deepEqual(item.tags, ["chauffage", "Grenoble"]);
  assert.equal(item.confidence, "user-confirmed");
});

test("empty memory title or body is rejected", () => {
  assert.throws(() => createMemoryRecord({ title: "", body: "Texte" }), TypeError);
  assert.throws(() => createMemoryRecord({ title: "Titre", body: " " }), TypeError);
});

test("search ranks title matches above body matches and returns source kind", () => {
  const results = searchMemory("chauffage Grenoble", {
    memories: [
      { id: "a", title: "Chauffage Grenoble", body: "Projet local", category: "Travail" },
      { id: "b", title: "Mon activité", body: "Je travaille dans le chauffage à Grenoble", category: "Personnel" }
    ],
    notes: [{ id: "c", title: "Chauffage", body: "Grenoble", date: "2026-12-21" }],
    projects: []
  });

  assert.equal(results[0].id, "a");
  assert.equal(results[0].kind, "Mémoire");
  assert.ok(results.some(item => item.kind === "Note"));
  assert.deepEqual(results[0].matched.sort(), ["chauffage", "grenoble"]);
});

test("search handles missing collections and caps result count", () => {
  assert.deepEqual(searchMemory("bonjour", {}), []);
  const memories = Array.from({ length: 30 }, (_, i) => ({
    id: String(i), title: "Projet MARVIN", body: "Assistant intelligent"
  }));
  assert.equal(searchMemory("MARVIN", { memories }, 100).length, 20);
});
