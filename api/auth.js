import { timingSafeEqual } from "node:crypto";

export function isValidBearerToken(authorization, expectedToken) {
  if (typeof authorization !== "string" || typeof expectedToken !== "string" || !expectedToken) return false;
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  if (!match) return false;
  const supplied = Buffer.from(match[1], "utf8");
  const expected = Buffer.from(expectedToken, "utf8");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function requireApiAccess(req, res) {
  const expectedToken = process.env.MARVIN_API_ACCESS_TOKEN;
  if (!expectedToken) {
    res.status(503).json({ error: "MARVIN_API_ACCESS_TOKEN n'est pas configuré sur le serveur." });
    return false;
  }
  if (!isValidBearerToken(req?.headers?.authorization, expectedToken)) {
    res.status(401).json({ error: "Accès refusé : jeton personnel absent ou invalide." });
    return false;
  }
  return true;
}
