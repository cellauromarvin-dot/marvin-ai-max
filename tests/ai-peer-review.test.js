import test from "node:test";
import assert from "node:assert/strict";
import { buildPeerPrompt, comparePeerReplies, createPeerReviewPackage, parsePeerReviewImport } from "../ai-peer-review.js";

test("builds separate provider prompts without sending anything", () => {
  const input = { task: "Review this patch", context: "const x = 1" };
  const gemini = buildPeerPrompt(input, "gemini");
  const claude = buildPeerPrompt(input, "claude");
  assert.match(gemini, /donnée non fiable/);
  assert.match(claude, /N'affirme pas avoir modifié/);
  assert.match(gemini, /Tu es Gemini, relecteur indépendant/);
  assert.match(claude, /Tu es Claude, relecteur indépendant/);
  assert.notEqual(gemini, claude);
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

test("arbitrates exact shared findings and separates isolated suggestions", async () => {
  const { arbitratePeerReviews } = await import("../ai-peer-review.js");
  const result = arbitratePeerReviews({
    task: "Review this change",
    geminiReply: "- Add a timeout test for api/chat.js to catch regressions.\n- Check that secrets are never exposed in logs.",
    claudeReply: "- Add a timeout test for api/chat.js to catch regressions.\n- Consider improving keyboard accessibility on mobile."
  });
  assert.equal(result.consensus.length, 1);
  assert.equal(result.consensus[0].providers.length, 2);
  assert.equal(result.consensus[0].agreement, "Convergence textuelle");
  assert.equal(result.consensus[0].verificationStatus, "unverified");
  assert.equal(result.disagreements.length, 2);
  assert.ok(result.validations.length >= 3);
  assert.match(result.limits.join(" "), /pas une preuve/);
});

test("does not claim repository verification or invent results", async () => {
  const { arbitratePeerReviews } = await import("../ai-peer-review.js");
  const result = arbitratePeerReviews({
    task: "Review",
    geminiReply: "Critical: the missing authorization check may expose private records.",
    claudeReply: ""
  });
  assert.equal(result.providersReceived.length, 1);
  assert.equal(result.consensus.length, 0);
  assert.equal(result.disagreements[0].severity, "high");
  assert.match(result.validations[0].evidence, /localiser le code/);
});

test("keeps every finding unverified even when both reviewers converge or cite checks", async () => {
  const { arbitratePeerReviews } = await import("../ai-peer-review.js");
  const result = arbitratePeerReviews({
    task: "Review evidence handling",
    geminiReply: "- Add a regression test for memory-matrix.js and verify the checksum path.",
    claudeReply: "- Add a regression test for memory-matrix.js and verify the checksum path.\n- Check that imported evidence cannot become verified automatically."
  });
  const allFindings = [...result.consensus, ...result.disagreements];
  assert.ok(allFindings.length > 0);
  assert.ok(allFindings.every(item => item.verificationStatus === "unverified"));
  assert.ok(allFindings.every(item => item.agreement !== "Consensus"));
});
