import { timingSafeEqual } from "node:crypto";

export function isAuthorized(req, envName = "MARVIN_API_ACCESS_TOKEN") {
  const expected = process.env[envName] || "";
  const supplied = String(req?.headers?.authorization || "").replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(supplied, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isAccessTokenConfigured(envName = "MARVIN_API_ACCESS_TOKEN") {
  return Boolean(process.env[envName]);
}
