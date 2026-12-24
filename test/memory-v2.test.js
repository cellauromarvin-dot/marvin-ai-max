import test from "node:test";
import assert from "node:assert/strict";
import { analyzeMemory, createBackupEnvelope, validateBackup } from "../lib/memory-v2.js";

test("detects identical titles without deleting or merging records", () => {
  const memories = [
    { id: "a", title: "Mon activité", body: "Je travaille dans le chauffage." },
    { id: "b", title: "Mon activité", body: "Je suis installateur thermique." }
  ];
  const report = analyzeMemory(memories);
  assert.equal(report.total, 2);
  assert.equal(report.duplicatePairs, 1);
  assert.equal(report.duplicates[0].confidence, "titre identique");
  assert.equal(memories.length, 2);
});

test("does not treat missing or punctuation-only titles as identical", () => {
  const report = analyzeMemory([
    { id: "a", body: "Une découverte sur les réseaux thermiques." },
    { id: "b", body: "Une note sur la mémoire collective." },
    { id: "c", title: "!!!", body: "Une troisième information indépendante." },
    { id: "d", title: "???", body: "Une quatrième information indépendante." }
  ]);
  assert.equal(report.duplicatePairs, 0);
});

test("detects close title and content pairs", () => {
  const report = analyzeMemory([
    { id: "a", title: "Projet chauffage Grenoble", body: "Installation chaudière gaz et sous station thermique." },
    { id: "b", title: "Projet chauffage à Grenoble", body: "Installation chaudière gaz et sous station thermique." }
  ]);
  assert.equal(report.duplicatePairs, 1);
});

test("does not flag unrelated memories", () => {
  const report = analyzeMemory([
    { id: "a", title: "Recette croziflette", body: "Fromage pommes de terre." },
    { id: "b", title: "Projet MARVIN", body: "Assistant local et mémoire." }
  ]);
  assert.equal(report.duplicatePairs, 0);
});

test("creates a versioned backup envelope with collection counts", () => {
  const backup = createBackupEnvelope({ memories: [{ title: "A", body: "B" }], notes: [], projects: [], messages: [] }, "2026-12-22T00:00:00.000Z");
  assert.equal(backup.schemaVersion, 2);
  assert.equal(backup.format, "marvin-backup");
  assert.equal(backup.counts.memories, 1);
  assert.equal(validateBackup(backup).valid, true);
});

test("rejects malformed or incomplete backups", () => {
  assert.equal(validateBackup(null).valid, false);
  assert.equal(validateBackup({ memories: [], notes: [] }).valid, false);
  assert.equal(validateBackup({ memories: [{ title: 2, body: "B" }], notes: [], projects: [], messages: [] }).valid, false);
});

test("reports missing metadata for legacy records", () => {
  const report = analyzeMemory([{ id: "old", title: "Ancienne", body: "Contenu" }]);
  assert.equal(report.missingMetadata, 1);
});
