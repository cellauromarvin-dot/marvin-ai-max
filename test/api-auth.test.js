import test from "node:test";
import assert from "node:assert/strict";
import { isAuthorized, isAccessTokenConfigured } from "../api/_auth.js";

test("bearer token is required and compared exactly", () => {
  const previous = process.env.MARVIN_API_ACCESS_TOKEN;
  process.env.MARVIN_API_ACCESS_TOKEN = "test-token-123";
  try {
    assert.equal(isAccessTokenConfigured(), true);
    assert.equal(isAuthorized({ headers: { authorization: "Bearer test-token-123" } }), true);
    assert.equal(isAuthorized({ headers: { authorization: "Bearer wrong-token" } }), false);
    assert.equal(isAuthorized({ headers: {} }), false);
  } finally {
    if (previous === undefined) delete process.env.MARVIN_API_ACCESS_TOKEN;
    else process.env.MARVIN_API_ACCESS_TOKEN = previous;
  }
});

test("missing configured token never authorizes a request", () => {
  const previous = process.env.MARVIN_API_ACCESS_TOKEN;
  delete process.env.MARVIN_API_ACCESS_TOKEN;
  try {
    assert.equal(isAccessTokenConfigured(), false);
    assert.equal(isAuthorized({ headers: { authorization: "Bearer anything" } }), false);
  } finally {
    if (previous === undefined) delete process.env.MARVIN_API_ACCESS_TOKEN;
    else process.env.MARVIN_API_ACCESS_TOKEN = previous;
  }
});
