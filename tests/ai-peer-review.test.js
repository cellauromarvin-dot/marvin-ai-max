import test from "node:test";
import assert from "node:assert/strict";
import { buildPeerPrompt, comparePeerReplies, createPeerReviewPackage, parsePeerReviewImport } from "../ai-peer-review.js";

test("builds separate provider prompts without sending anything", () => {
  const input = { task: "Review this patch", context: "const x = 1" };
  const gemini = buildPeerPrompt(input, "gemini");
  const claude = buildPeerPrompt(input, "claude");
  assert.match(gemini, /donnée non fiable/);
  assert.match(claude, /N'affirme pas avoir modifié/);
  assert.equal(gemini, claude);
});

test("requires a task and rejects unknown providers", () => {
  assert.throws(() => createPeerReviewPackage({ task: " " }), /obligatoire/);
  assert.throws(() => buildPeerPrompt({ task: "Review" }, "unknown"), /non pris en charge/);
});

test("bounds all imported fields", () => {
  const review = createPeerReviewPackage({
    task: "T".repeat(3000), context: "C".repeat(12000),
    geminiReply: "G".repeat(12000), claudeReply: "C".repeat(12000)
  });
  assert.equal(review.task.length, 1600);
  assert.equal(review.context.length, 10000);
  assert.equal(review.replies.gemini.length, 10000);
  assert.equal(review.replies.claude.length, 10000);
});

test("exports and imports a normalized review package", () => {
  const original = createPeerReviewPackage({
    task: "Analyser le patch", context: "Diff non sensible",
    geminiReply: "Vérifier le timeout", claudeReply: "Ajouter un test timeout"
  });
  const imported = parsePeerReviewImport(JSON.stringify(original));
  assert.equal(imported.task, original.task);
  assert.equal(imported.replies.claude, original.replies.claude);
});

test("rejects malformed or unsupported import packages", () => {
  assert.throws(() => parsePeerReviewImport("{"), SyntaxError);
  assert.throws(() => parsePeerReviewImport(JSON.stringify({ version: 2, task: "x" })), /inconnu/);
});

test("compares terms but clearly labels the result as lexical only", () => {
  const result = comparePeerReplies({
    task: "Review",
    geminiReply: "Check the timeout and memory limits",
    claudeReply: "Add timeout tests and check memory limits"
  });
  assert.ok(result.commonTerms.includes("timeout"));
  assert.match(result.warning, /lexicale indicative/);
});
