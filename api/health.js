export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const allowedOrigins = new Set(["https://marvin-ai-max.vercel.app", "https://cellauromarvin-dot.github.io"]);
  const origin = req.headers.origin;
  if (allowedOrigins.has(origin)) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(204).end();
  res.status(200).json({ ok: true, service: "MARVIN AI MAX", apiKeyConfigured: Boolean(process.env.OPENAI_API_KEY), apiAccessTokenConfigured: Boolean(process.env.MARVIN_API_ACCESS_TOKEN), videoApiKeyConfigured: Boolean(process.env.RUNWAYML_API_SECRET), videoAccessTokenConfigured: Boolean(process.env.MARVIN_VIDEO_ACCESS_TOKEN) });
}
