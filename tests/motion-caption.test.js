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


test("automatic storyboard preserves manual images, deduplicates sources and fills up to six scenes", async () => {
  const html = await readFile(new URL("../motion-engine.html", import.meta.url), "utf8");
  const start = html.indexOf("async function autoFilm()");
  const end = html.indexOf("\nfunction startMusic()", start);
  assert.ok(start >= 0 && end > start, "autoFilm function is present");
  const autoFilm = html.slice(start, end);
  assert.doesNotMatch(autoFilm, /activeImages\\s*=\\s*\\[\\]/, "manual selections must not be cleared");
  assert.match(autoFilm, /activeImages\\.some\\(scene=>scene\\.page===info\\.descriptionurl\\)/);
  assert.match(autoFilm, /activeImages\\.length>=6/);
  assert.match(autoFilm, /unique\\.length&&activeImages\\.length<6/);
  assert.match(autoFilm, /clauses\\.slice\\(0,6\\)/);
  assert.match(autoFilm, /Array\\.from\\(\\{length:6\\}/);
  assert.match(autoFilm, /\\[\\.\\.\\.new Set\\(queries\\)\\]\\.slice\\(0,6\\)/);
});
