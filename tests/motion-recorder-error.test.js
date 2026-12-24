import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("MediaRecorder errors never expose a partial export as a completed video", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");

  const errorHandler = html.indexOf("recorder.onerror=()=>{recorderFailed=true;");
  assert.notEqual(errorHandler, -1, "the MediaRecorder error handler exists");
  assert.ok(html.includes("stopping=true;if(raf)cancelAnimationFrame(raf);raf=0;", errorHandler),
    "an error stops the animation loop");
  assert.ok(html.includes("stream.getTracks().forEach(track=>track.stop());stream=null", errorHandler),
    "an error releases the captured media tracks");
  assert.ok(html.includes("stopMusic();", errorHandler),
    "an error releases generated audio resources");

  const failedExport = html.indexOf("if(recorderFailed){chunks=[];", errorHandler);
  assert.notEqual(failedExport, -1, "the failed-export branch exists");
  const failedReturn = html.indexOf("return}", failedExport);
  assert.notEqual(failedReturn, -1, "the failed-export branch returns early");
  const failedBranch = html.slice(failedExport, failedReturn);
  assert.doesNotMatch(failedBranch, /lastVideoBlob\s*=|lastVideoUrl\s*=|revokeObjectURL/,
    "a failed export cannot replace or revoke the previous successful export");

  assert.ok(html.includes('$("generate").disabled=false', failedExport),
    "generation is re-enabled after an error");
  assert.ok(html.includes("recorderFailed=false;const duration=", errorHandler),
    "a later generation resets the failure flag");
});
