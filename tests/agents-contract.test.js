import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/agents.js";

function responseRecorder() {
  const result = { headers: {}, statusCode: 200, body: null };
  return {
    result,
    setHeader(name, value) { result.headers[name] = value; },
    status(code) { result.statusCode = code; return this; },
    json(body) { result.body = body; return this; },
    end() { return this; }
  };
}

test("reports six agents separately from eight model calls", async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  const previousFetch = globalThis.fetch;
  let calls = 0;
  process.env.OPENAI_API_KEY = "test-only-not-a-real-secret";
  globalThis.fetch = async () => {
    calls += 1;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "Hypothèse testable, incertitude et test de réfutation." } }] })
    };
  };

  try {
    const res = responseRecorder();
    await handler({ method: "POST", headers: {}, body: { goal: "Tester le conseil multi-agents" } }, res);
    assert.equal(res.result.statusCode, 200);
    assert.equal(calls, 8);
    assert.equal(res.result.body.agentCount, 6);
    assert.equal(res.result.body.roles, 6);
    assert.equal(res.result.body.calls, 8);
    assert.equal(res.result.body.agents.length, 6);
    assert.equal(new Set(res.result.body.agents).size, 6);
    assert.equal(res.result.body.actionsExecuted, false);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  }
});

test("refuses remote execution when the server key is missing", async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  const previousFetch = globalThis.fetch;
  let calls = 0;
  delete process.env.OPENAI_API_KEY;
  globalThis.fetch = async () => {
    calls += 1;
    throw new Error("fetch must not be called without a key");
  };

  try {
    const res = responseRecorder();
    await handler({ method: "POST", headers: {}, body: { goal: "Test sans clé" } }, res);
    assert.equal(res.result.statusCode, 503);
    assert.match(res.result.body.error, /OPENAI_API_KEY/);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  }
});
