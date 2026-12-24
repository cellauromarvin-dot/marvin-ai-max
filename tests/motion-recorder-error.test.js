import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("MediaRecorder errors never expose a partial export as a completed video", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  assert.match(html, /recorder\\.onerror\\s*=\\s*\\(\\)=>\\{recorderFailed=true/);
  assert.match(html, /recorder\\.onerror\\s*=\\s*\\(\\)=>\\{recorderFailed=true;stopping=true;if\\(raf\\)cancelAnimationFrame\\(raf\\);raf=0;if\\(stream\\)\\{stream\\.getTracks\\(\\)\\.forEach\\(track=>track\\.stop\\(\\)\\);stream=null\\}stopMusic\\(\\)/);
  assert.match(html, /if\\(recorderFailed\\)\\{chunks=\\[\\];[\\s\\S]*?Export interrompu par une erreur/);
  const failureBranch = html.match(/if\\(recorderFailed\\)\\{chunks=\\[\\];([\\s\\S]*?)return\\}/);
  assert.ok(failureBranch, "the failed-export branch must return before successful-blob creation");
  assert.doesNotMatch(failureBranch[1], /lastVideoBlob\\s*=|lastVideoUrl\\s*=|revokeObjectURL/);
  assert.match(html, /if\\(recorderFailed\\)\\{chunks=\\[\\];[\\s\\S]*?\\$\\(\\"generate\\"\\)\\.disabled=false/);
  assert.match(html, /recorderFailed=false;const duration=/);
});
