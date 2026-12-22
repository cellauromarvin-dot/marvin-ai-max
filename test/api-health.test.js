import test from "node:test";
import assert from "node:assert/strict";
import health from "../api/health.js";

function responseMock() {
  return {
    headers: {},
    code: 200,
    body: undefined,
    ended: false,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(value) { this.body = value; return this; },
    end() { this.ended = true; return this; }
  };
}

test("health endpoint reports service status without exposing secrets", () => {
  const previous = {
    openai: process.env.OPENAI_API_KEY,
    runway: process.env.RUNWAYML_API_SECRET,
    video: process.env.MARVIN_VIDEO_ACCESS_TOKEN
  };
  delete process.env.OPENAI_API_KEY;
  delete process.env.RUNWAYML_API_SECRET;
  delete process.env.MARVIN_VIDEO_ACCESS_TOKEN;
  try {
    const res = responseMock();
    health({ method: "GET" }, res);
    assert.equal(res.code, 200);
    assert.deepEqual(res.body, {
      ok: true,
      service: "MARVIN AI MAX",
      apiKeyConfigured: false,
      videoApiKeyConfigured: false,
      videoAccessTokenConfigured: false
    });
    assert.equal(JSON.stringify(res.body).includes("sk-"), false);
  } finally {
    if (previous.openai === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previous.openai;
    if (previous.runway === undefined) delete process.env.RUNWAYML_API_SECRET;
    else process.env.RUNWAYML_API_SECRET = previous.runway;
    if (previous.video === undefined) delete process.env.MARVIN_VIDEO_ACCESS_TOKEN;
    else process.env.MARVIN_VIDEO_ACCESS_TOKEN = previous.video;
  }
});

test("health endpoint handles browser preflight without running provider calls", () => {
  const res = responseMock();
  health({ method: "OPTIONS" }, res);
  assert.equal(res.code, 204);
  assert.equal(res.ended, true);
  assert.equal(res.headers["Cache-Control"], "no-store");
});
