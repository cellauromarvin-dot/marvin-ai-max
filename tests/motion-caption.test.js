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


test("replaces the previous export object URL before creating another", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  assert.match(html, /if\(lastVideoUrl\)URL\.revokeObjectURL\(lastVideoUrl\);lastVideoUrl=URL\.createObjectURL\(lastVideoBlob\)/);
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
