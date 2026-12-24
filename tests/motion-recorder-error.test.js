import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("MediaRecorder errors release resources and unlock the next export after stop", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const errorHandler = html.indexOf("recorder.onerror=()=>{");
  const start = html.indexOf("recorder.start(500)");
  const stopHandler = html.indexOf("recorder.onstop=()=>{");
  assert.ok(errorHandler >= 0 && start > errorHandler, "error handler is installed before recording starts");
  assert.ok(stopHandler > errorHandler, "stop finalization handler is present");
  const errorFlow = html.slice(errorHandler, start);
  assert.match(errorFlow, /recorderFailed=true/);
  assert.match(errorFlow, /stopMusic\(\)/);
  assert.match(errorFlow, /stream\.getTracks\(\)\.forEach/);
  assert.match(errorFlow, /recorder\.stop\(\)/);
  const finalization = html.slice(stopHandler, html.indexOf("recorder.start(500)", stopHandler));
  assert.match(finalization, /if\(recorderFailed\)/);
  assert.match(finalization, /chunks=\[\]/);
  assert.match(finalization, /\$\("generate"\)\.disabled=false/);
  assert.match(finalization, /Échec de l’enregistrement/);
});
