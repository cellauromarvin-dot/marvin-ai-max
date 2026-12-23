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
