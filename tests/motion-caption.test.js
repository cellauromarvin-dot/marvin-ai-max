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
  assert.equal(invoke(2, 10), values[0]);
  assert.equal(invoke(2.6, 10), values[1]);
  assert.equal(invoke(10, 10), values[1]);
});


test("music waits for a suspended AudioContext to become running", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const start = html.indexOf("async function ensureAudioContextRunning(");
  const end = html.indexOf("\nasync function startMusic", start);
  assert.ok(start >= 0 && end > start, "audio readiness helper is present");
  const ensureAudioContextRunning = new Function("return (" + html.slice(start, end) + ")")();
  let resumed = false;
  const context = {
    state: "suspended",
    async resume() {
      await Promise.resolve();
      resumed = true;
      this.state = "running";
    }
  };
  assert.equal(await ensureAudioContextRunning(context), true);
  assert.equal(resumed, true);
  assert.equal(context.state, "running");
});

test("music readiness reports false when the context cannot resume", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const start = html.indexOf("async function ensureAudioContextRunning(");
  const end = html.indexOf("\nasync function startMusic", start);
  const ensureAudioContextRunning = new Function("return (" + html.slice(start, end) + ")")();
  const context = { state: "suspended", async resume() {} };
  assert.equal(await ensureAudioContextRunning(context), false);
});


test("cancelled generation releases tracks after asynchronous audio startup", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const start = html.indexOf("const audioTracks=await startMusic();");
  const recorder = html.indexOf("recorder=new MediaRecorder", start);
  assert.ok(start >= 0 && recorder > start, "audio startup precedes recorder creation");
  const guard = html.slice(start, recorder);
  assert.match(guard, /if\(stopping\)\{/);
  assert.match(guard, /audioTracks\.forEach\(track=>track\.stop\(\)\)/);
  assert.match(guard, /stream\.getTracks\(\)\.forEach\(track=>track\.stop\(\)\)/);
  assert.match(guard, /stream=null;stopMusic\(\)/);
});


test("every caption receives a readable minimum display time", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const start = html.indexOf("function getCaption(");
  const end = html.indexOf("\nfunction palette", start);
  assert.ok(start >= 0 && end > start, "getCaption function is present");
  const narration = { value: "Court.\nUne phrase beaucoup plus longue." };
  const getCaption = new Function("$", "return (" + html.slice(start, end) + ")")(
    id => id === "narration" ? narration : null
  );
  assert.equal(getCaption(0, 10), "Court.");
  assert.equal(getCaption(1.19, 10), "Court.");
  assert.equal(getCaption(1.2, 10), "Court.");
  assert.equal(getCaption(2.2, 10), "Court.");
  assert.equal(getCaption(2.6, 10), "Une phrase beaucoup plus longue.");
  assert.equal(getCaption(10, 10), "Une phrase beaucoup plus longue.");
  assert.equal(getCaption(0, 1), "Court.");
  assert.equal(getCaption(0.5, 1), "Une phrase beaucoup plus longue.");
});
