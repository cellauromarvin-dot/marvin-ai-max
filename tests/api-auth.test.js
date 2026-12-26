import test from "node:test";
import assert from "node:assert/strict";
import { isValidBearerToken } from "../api/auth.js";

test("accepts only the exact configured bearer token", () => {
  assert.equal(isValidBearerToken("Bearer a-strong-token", "a-strong-token"), true);
  assert.equal(isValidBearerToken("bearer a-strong-token", "a-strong-token"), true);
});

test("rejects missing, malformed, and incorrect bearer tokens", () => {
  for (const header of [undefined, "", "a-strong-token", "Basic a-strong-token", "Bearer wrong", "Bearer a-strong-token "]) {
    assert.equal(isValidBearerToken(header, "a-strong-token"), false);
  }
});

test("rejects an absent configured token", () => {
  assert.equal(isValidBearerToken("Bearer anything", ""), false);
  assert.equal(isValidBearerToken("Bearer anything", undefined), false);
});
