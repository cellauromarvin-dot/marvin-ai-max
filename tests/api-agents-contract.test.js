import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/agents.js";

test("agents API reports six agents separately from its eight model calls", async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  const previousFetch = globalThis.fetch;
  let calls = 0;
  process.env.OPENAI_API_KEY = "test-only-not-a-real-secret";
  globalThis.fetch = async () => {
    calls += 1;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "Proposition de test." } }] })
    };
  };

  const response = {
    headers: {},
    statusCode: null,
    payload: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; }
  };

  try {
    await handler({ method: "POST", headers: {}, body: { goal: "Tester le contrat des agents." } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.roles, 6);
    assert.equal(response.payload.agents.length, 6);
    assert.equal(response.payload.calls, 8);
    assert.equal(calls, 8);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  }
});
