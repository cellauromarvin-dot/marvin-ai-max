import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("manual stop does not re-enable generation before MediaRecorder finalizes", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const stopHandler = html.match(/\$\("stop"\)\.addEventListener\("click",\(\)=>\{([\s\S]*?)\}\);/);
  assert.ok(stopHandler, "manual stop handler exists");
  assert.match(stopHandler[1], /stop\(\)/);
  assert.match(stopHandler[1], /Finalisation du fichier en cours/);
  assert.doesNotMatch(stopHandler[1], /\$\("generate"\)\.disabled\s*=\s*false/);
  assert.match(html, /recorder\.onstop\s*=\s*\(\)=>\{[\s\S]*?\$\("generate"\)\.disabled=false/);
});
