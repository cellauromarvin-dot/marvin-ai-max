import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/agents.js";

function responseRecorder() {
  const result = { headers: {}, statusCode: 200, body: null, ended: false };
  return {
    result,
    setHeader(name, value) { result.headers[name] = value; },
    status(code) { result.statusCode = code; return this; },
    json(body) { result.body = body; return this; },
    end() { result.ended = true; return this; }
  };
}

test("CORS reflects only explicitly allowed origins", async () => {
  const allowed = responseRecorder();
  await handler({
    method: "GET",
    headers: { origin: "https://marvin-ai-max.vercel.app" }
  }, allowed);

  assert.equal(allowed.result.statusCode, 405);
  assert.equal(
    allowed.result.headers["Access-Control-Allow-Origin"],
    "https://marvin-ai-max.vercel.app"
  );
  assert.equal(allowed.result.headers.Vary, "Origin");

  const untrusted = responseRecorder();
  await handler({
    method: "GET",
    headers: { origin: "https://example.invalid" }
  }, untrusted);

  assert.equal(untrusted.result.statusCode, 405);
  assert.equal(
    Object.hasOwn(untrusted.result.headers, "Access-Control-Allow-Origin"),
    false
  );
  assert.equal(untrusted.result.headers.Vary, "Origin");
});

test("CORS preflight does not reflect an untrusted origin", async () => {
  const res = responseRecorder();
  await handler({
    method: "OPTIONS",
    headers: { origin: "https://example.invalid" }
  }, res);

  assert.equal(res.result.statusCode, 204);
  assert.equal(res.result.ended, true);
  assert.equal(
    Object.hasOwn(res.result.headers, "Access-Control-Allow-Origin"),
    false
  );
});
