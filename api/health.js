export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "https://cellauromarvin-dot.github.io");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(204).end();
  res.status(200).json({
    ok: true,
    service: "MARVIN AI MAX",
    apiAccessTokenConfigured: Boolean(process.env.MARVIN_API_ACCESS_TOKEN),
    apiKeyConfigured: Boolean(process.env.OPENAI_API_KEY),
    videoApiKeyConfigured: Boolean(process.env.RUNWAYML_API_SECRET),
    videoAccessTokenConfigured: Boolean(process.env.MARVIN_VIDEO_ACCESS_TOKEN)
  });
}
