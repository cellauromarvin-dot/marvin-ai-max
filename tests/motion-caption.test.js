import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("video captions split on real whitespace before applying the two-line limit", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  assert.match(html, /caption\.split\(\/\\s\+\/\)/);
  assert.doesNotMatch(html, /caption\.split\(\/\\\\s\+\/\)/);
  assert.match(html, /if\(captionLines\.length>2\)/);
});

test("long scene titles are constrained to the available canvas width", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  assert.match(html, /ctx\.fillText\(v,w\/2,h\*\.70\+\(i-\(Math\.min\(lines\.length,3\)-1\)\/2\)\*\(size\*1\.15\),max\)/);
});

test("caption timing gives longer lines proportionally more screen time", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const start = html.indexOf("function getCaption(");
  const end = html.indexOf("\nfunction palette", start);
  assert.ok(start >= 0 && end > start, "getCaption function is present");
  const getCaption = new Function("$", "return (" + html.slice(start, end) + ")")(id => id === "narration" ? narration : null);
  const values = ["Court.", "Une phrase nettement plus longue."];
  const narration = { value: values.join("\n") };
  const invoke = (time, duration) => getCaption.call(null, time, duration);
  assert.equal(invoke(0, 10), values[0]);
  assert.equal(invoke(1, 10), values[0]);
  assert.equal(invoke(2, 10), values[1]);
  assert.equal(invoke(10, 10), values[1]);
});


test("replaces the previous export object URL before creating another", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  assert.match(html, /if\(lastVideoUrl\)URL\.revokeObjectURL\(lastVideoUrl\);lastVideoUrl=URL\.createObjectURL\(lastVideoBlob\)/);
});

test("recording callbacks keep chunks isolated and ignore stale sessions", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  assert.match(html, /recordingSessionId=0/);
  assert.match(html, /const sessionId=\+\+recordingSessionId,recordingChunks=\[\]/);
  assert.match(html, /currentRecorder\.ondataavailable=e=>\{if\(e\.data&&e\.data\.size\)recordingChunks\.push\(e\.data\)\}/);
  assert.match(html, /if\(sessionId!==recordingSessionId\)return/);
  assert.match(html, /const type=currentRecorder\.mimeType\|\|"video\/webm";const completedBlob=new Blob\(recordingChunks,\{type\}\)/);
});

test("empty recording output preserves the previous successful export", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const start = html.indexOf("currentRecorder.onstop=");
  const end = html.indexOf("\ncurrentRecorder.start", start);
  assert.ok(start >= 0 && end > start, "recording finalizer is present");
  const finalizer = html.slice(start, end);
  const create = finalizer.indexOf("const completedBlob=new Blob(recordingChunks,{type})");
  const guard = finalizer.indexOf("if(!completedBlob.size)");
  const replace = finalizer.indexOf("lastVideoBlob=completedBlob");
  assert.ok(create >= 0 && guard > create && replace > guard,
    "the completed Blob must be checked before replacing the previous export");
  assert.match(finalizer, /Le dernier export est conservé/);
  assert.match(finalizer, /return\}/);
});

test("empty recording keeps the previous export accessible in the Studio", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const start = html.indexOf("currentRecorder.onstop=");
  const end = html.indexOf("\ncurrentRecorder.start", start);
  assert.ok(start >= 0 && end > start, "recording finalizer is present");
  const finalizer = html.slice(start, end);
  assert.ok(finalizer.includes("if(lastVideoBlob&&lastVideoUrl)"));
  assert.ok(finalizer.includes('$("download").href=lastVideoUrl'));
  assert.ok(finalizer.includes('$("result").hidden=false'));
});


test("manual stop waits for MediaRecorder onstop before allowing another generation", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const clickStart = html.indexOf('$("stop").addEventListener("click"');
  const clickEnd = html.indexOf(';', clickStart);
  assert.ok(clickStart >= 0 && clickEnd > clickStart, "manual stop handler is present");
  const stopHandler = html.slice(clickStart, clickEnd + 1);
  assert.doesNotMatch(stopHandler, /\$\("generate"\)\.disabled=false/);
  const finalizerStart = html.indexOf("currentRecorder.onstop=");
  const finalizerEnd = html.indexOf("\\ncurrentRecorder.start", finalizerStart);
  assert.ok(finalizerStart >= 0 && finalizerEnd > finalizerStart, "recording finalizer is present");
  assert.match(html.slice(finalizerStart, finalizerEnd), /\$\("generate"\)\.disabled=false/);
});
