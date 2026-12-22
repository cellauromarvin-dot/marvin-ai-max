import RunwayML from "@runwayml/sdk";
import { timingSafeEqual } from "node:crypto";

const ALLOWED_ORIGINS = new Set(["https://marvin-ai-max.vercel.app", "https://cellauromarvin-dot.github.io"]);
const RATES = Object.freeze({ "480p": 3.552, "720p": 7.104, "1080p": 14.208 });
const RATIOS = new Set(["9:16", "16:9", "1:1"]);

function estimate(duration, resolution) {
  const credits = Math.ceil(duration * RATES[resolution]);
  return { credits, usd: Number((credits * 0.01).toFixed(2)) };
}

function authorized(req) {
  const expected = process.env.MARVIN_VIDEO_ACCESS_TOKEN || "";
  const supplied = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

function client() {
  return new RunwayML({
    apiKey: process.env.RUNWAYML_API_SECRET,
    maxRetries: 0,
    timeout: 25000
  });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.has(origin)) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (!["GET", "POST"].includes(req.method)) {
    return res.status(405).json({ error: "Méthode non autorisée." });
  }
  if (!authorized(req)) {
    return res.status(process.env.MARVIN_VIDEO_ACCESS_TOKEN ? 401 : 503).json({
      error: process.env.MARVIN_VIDEO_ACCESS_TOKEN
        ? "Jeton d'accès vidéo invalide."
        : "Configure MARVIN_VIDEO_ACCESS_TOKEN sur le serveur."
    });
  }
  if (!process.env.RUNWAYML_API_SECRET) {
    return res.status(503).json({ error: "Configure RUNWAYML_API_SECRET sur le serveur." });
  }

  try {
    const runway = client();
    if (req.method === "GET") {
      const taskId = String(req.query?.taskId || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(taskId)) {
        return res.status(400).json({ error: "Identifiant de génération invalide." });
      }
      const task = await runway.tasks.retrieve(taskId);
      return res.status(200).json({ task });
    }

    const body = req.body || {};
    const duration = Number(body.duration);
    const resolution = String(body.resolution || "");
    const ratio = String(body.ratio || "");
    const promptText = typeof body.promptText === "string" ? body.promptText.trim() : "";
    if (!Number.isInteger(duration) || duration < 3 || duration > 60) {
      return res.status(400).json({ error: "La durée doit être comprise entre 3 et 60 secondes." });
    }
    if (!Object.hasOwn(RATES, resolution) || !RATIOS.has(ratio)) {
      return res.status(400).json({ error: "Qualité ou format vidéo non pris en charge." });
    }
    if (!promptText || Buffer.byteLength(promptText, "utf8") > 2048) {
      return res.status(400).json({ error: "Le prompt doit contenir entre 1 et 2048 octets UTF-8." });
    }

    const quote = estimate(duration, resolution);
    const confirmed = Number(body.confirmedCostUsd);
    if (body.confirm !== true || !Number.isFinite(confirmed) || Math.abs(confirmed - quote.usd) > 0.001) {
      return res.status(409).json({
        error: "Confirmation du coût manquante ou dépassée. Vérifie le devis avant de relancer.",
        estimate: { ...quote, model: "pixverse_v7", resolution, duration }
      });
    }

    const task = await runway.textToVideo.create({
      model: "pixverse_v7",
      promptText,
      ratio,
      duration,
      resolution,
      audio: true
    });
    return res.status(202).json({
      taskId: task.id,
      status: task.status || "PENDING",
      model: "pixverse_v7",
      resolution,
      duration,
      estimate: quote
    });
  } catch (error) {
    const status = Number(error?.status);
    if (status === 400 || status === 401 || status === 403 || status === 429) {
      return res.status(status).json({ error: error.message || "Le fournisseur vidéo a refusé la demande." });
    }
    return res.status(502).json({ error: "Le fournisseur vidéo est temporairement indisponible. Aucun nouvel essai automatique n'a été lancé." });
  }
}
