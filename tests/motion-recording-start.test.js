import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

// Execute the actual Motion Engine inline script with a deterministic DOM/canvas/recorder
// double. No paid services, audio hardware, network, or browser encoder needed.
const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function createStudio(faults = {}) {
  const elements = new Map(), streams = [], recorders = [], revoked = [];
  let urls = 0, pendingFrame = null;
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: text => ({ width: text.length * 10 })
  }, { get: (target, key) => Reflect.has(target, key) ? target[key] : () => {} });
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      value: "", checked: false, disabled: false, hidden: true, style: {},
      handlers: {}, addEventListener(type, cb) { this.handlers[type] = cb; }
    });
    return elements.get(id);
  }
  Object.assign(element("screen"), {
    width: 1280, height: 720,
    getContext: () => ctx,
    captureStream() {
      if (faults.capture) throw new Error("capture failed");
      const track = { stopped: false, stop() { this.stopped = true; } };
      const stream = { track, getTracks: () => [track], addTrack() {} };
      streams.push(stream);
      return stream;
    }
  });
  Object.assign(element("idea"), { value: "Un voyage" });
  Object.assign(element("narration"), { value: "Un voyage commence." });
  element("ratio").value = "portrait";
  element("duration").value = "10";
  element("quality").value = "720";

  class Recorder {
    constructor(stream) {
      if (faults.construct) throw new Error("constructor failed");
      this.state = "inactive";
      this.mimeType = "video/webm";
      this.stream = stream;
      recorders.push(this);
    }
    start() {
      if (faults.start) throw new Error("start failed");
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({ data: new Blob(["test recording"]) });
      // Real stop events arrive after the current call stack.
      queueMicrotask(() => this.onstop?.());
    }
  }
  if (!faults.noMimeProbe) Recorder.isTypeSupported = mime => mime.includes("webm");

  vm.runInNewContext(script, {
    document: { getElementById: element },
    window: { MediaRecorder: Recorder },
    MediaRecorder: Recorder,
    localStorage: { getItem: () => null, setItem() {} },
    URLSearchParams, location: { search: "" }, Blob,
    URL: { createObjectURL: () => "blob:test-" + ++urls, revokeObjectURL: url => revoked.push(url) },
    performance: { now: () => 0 },
    requestAnimationFrame: cb => (pendingFrame = cb, 1),
    cancelAnimationFrame: () => { pendingFrame = null; }
  });
  return { element, streams, recorders, revoked, generate: () => element("generate").handlers.click(),
    finishFrame: () => pendingFrame?.(10000), hasFrame: () => pendingFrame !== null };
}

test("actual Motion Engine generate button starts recording and exports the completed Blob", async () => {
  const studio = createStudio();
  await studio.generate();
  assert.equal(studio.recorders[0].state, "recording");
  assert.equal(studio.element("generate").disabled, true);
  assert.equal(studio.element("stop").disabled, false);
  assert.ok(studio.hasFrame());
  studio.finishFrame();
  await Promise.resolve();
  assert.equal(studio.element("result").hidden, false);
  assert.equal(studio.element("download").href, "blob:test-1");
  assert.match(studio.element("download").download, /\.webm$/);
  assert.equal(studio.element("generate").disabled, false);
  assert.equal(studio.streams[0].track.stopped, true);
});

for (const stage of ["capture", "construct", "start"]) {
  test("recorder startup recovers if " + stage + " throws and permits retry", async () => {
    const faults = { [stage]: true }, studio = createStudio(faults);
    await studio.generate();
    assert.equal(studio.element("generate").disabled, false);
    assert.equal(studio.element("stop").disabled, true);
    assert.match(studio.element("status").textContent, /Impossible de démarrer/);
    assert.equal(studio.element("result").hidden, true);
    assert.equal(studio.hasFrame(), false);
    assert.ok(studio.streams.every(stream => stream.track.stopped));
    faults[stage] = false;
    await studio.generate();
    assert.equal(studio.recorders.at(-1).state, "recording");
  });
}

test("failed recorder startup restores and preserves the earlier download", async () => {
  const faults = {}, studio = createStudio(faults);
  await studio.generate();
  studio.finishFrame();
  await Promise.resolve();
  const priorUrl = studio.element("download").href;
  faults.start = true;
  await studio.generate();
  assert.equal(studio.element("result").hidden, false);
  assert.equal(studio.element("download").href, priorUrl);
  assert.deepEqual(studio.revoked, []);
  // Delayed callback must not supersede the successful previous export.
  const failed = studio.recorders.at(-1);
  failed.ondataavailable({ data: new Blob(["late chunk"]) });
  failed.onstop();
  assert.equal(studio.element("download").href, priorUrl);
  assert.deepEqual(studio.revoked, []);
});

test("supports browser MediaRecorder without isTypeSupported by using default options", async () => {
  const studio = createStudio({ noMimeProbe: true });
  await studio.generate();
  assert.equal(studio.recorders[0].state, "recording");
});
