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

test("health endpoint reports configuration without exposing secrets", () => {
  const names = ["MARVIN_API_ACCESS_TOKEN", "OPENAI_API_KEY", "RUNWAYML_API_SECRET", "MARVIN_VIDEO_ACCESS_TOKEN"];
  const previous = Object.fromEntries(names.map(name => [name, process.env[name]]));
  for (const name of names) delete process.env[name];
  try {
    const res = responseMock();
    health({ method: "GET" }, res);
    assert.equal(res.code, 200);
    assert.deepEqual(res.body, {
      ok: true,
      service: "MARVIN AI MAX",
      apiAccessTokenConfigured: false,
      apiKeyConfigured: false,
      videoApiKeyConfigured: false,
      videoAccessTokenConfigured: false
    });
    assert.equal(JSON.stringify(res.body).includes("sk-"), false);
  } finally {
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
  }
});

test("health endpoint handles browser preflight", () => {
  const res = responseMock();
  health({ method: "OPTIONS" }, res);
  assert.equal(res.code, 204);
  assert.equal(res.ended, true);
  assert.equal(res.headers["Cache-Control"], "no-store");
});
