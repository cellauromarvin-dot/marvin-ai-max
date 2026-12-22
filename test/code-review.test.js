import test from "node:test";
import assert from "node:assert/strict";
import { reviewCodeDraft } from "../lib/code-review.js";

test("accepts a simple draft with tests without executing it", () => {
  const result = reviewCodeDraft({ files: [
    { path: "lib/math.js", content: "export const add = (a, b) => a + b;" },
    { path: "test/math.test.js", content: "import test from 'node:test';" }
  ] });
  assert.equal(result.status, "clear");
  assert.equal(result.executed, false);
  assert.equal(result.hasTests, true);
});

test("blocks dynamic code and process execution patterns", () => {
  const result = reviewCodeDraft({ files: [
    { path: "lib/unsafe.js", content: "eval('1'); child_process.execSync('id');" }
  ] });
  assert.equal(result.status, "blocked");
  assert.ok(result.findings.some(item => item.id === "dynamic-code"));
  assert.ok(result.findings.some(item => item.id === "process-execution"));
});

test("flags network, storage and missing tests for human review", () => {
  const result = reviewCodeDraft({ files: [
    { path: "lib/client.js", content: "fetch('/api'); localStorage.getItem('x');" }
  ] });
  assert.equal(result.status, "review");
  assert.ok(result.findings.some(item => item.id === "network"));
  assert.ok(result.findings.some(item => item.id === "missing-tests"));
});

test("rejects malformed drafts", () => {
  assert.throws(() => reviewCodeDraft({ files: [] }), TypeError);
});
