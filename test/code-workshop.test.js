import test from "node:test";
import assert from "node:assert/strict";
import { validateCodeDraft } from "../lib/code-workshop.js";

test("accepts a bounded source and test draft", () => {
  const draft = validateCodeDraft({
    summary: "Module de calcul",
    files: [{ path: "lib/calculator.js", content: "export const add = (a, b) => a + b;" }, { path: "test/calculator.test.js", content: "import test from 'node:test';" }],
    tests: ["Tester l'addition"], risks: ["Vérifier les entrées"]
  });
  assert.equal(draft.files.length, 2);
  assert.equal(draft.executed, false);
  assert.equal(draft.reviewRequired, true);
});

test("rejects traversal and absolute paths", () => {
  for (const path of ["../index.html", "/tmp/file.js", "lib/../../secret.js", "api/auth.js"]) {
    assert.throws(() => validateCodeDraft({ files: [{ path, content: "x" }] }));
  }
});

test("rejects duplicate paths, too many files and oversized files", () => {
  assert.throws(() => validateCodeDraft({ files: [{ path: "lib/a.js", content: "" }, { path: "lib/a.js", content: "" }] }));
  assert.throws(() => validateCodeDraft({ files: Array.from({ length: 7 }, (_, i) => ({ path: "lib/" + i + ".js", content: "" })) }));
  assert.throws(() => validateCodeDraft({ files: [{ path: "lib/a.js", content: "x".repeat(30001) }] }));
});
