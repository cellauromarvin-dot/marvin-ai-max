import { requireApiAccess } from "./auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const allowedOrigins = new Set(["https://marvin-ai-max.vercel.app", "https://cellauromarvin-dot.github.io"]);
  const origin = req.headers.origin;
  if (allowedOrigins.has(origin)) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
  if (!requireApiAccess(req, res)) return;
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(503).json({ error: "OPENAI_API_KEY n'est pas configurée sur le serveur." });
  const model = process.env.OPENAI_MODEL || "gpt-6-luna";
  const cases = [
    { id: "reasoning", name: "Raisonnement et calcul", prompt: "Un artisan facture 3 interventions de 2 h 30 à 52 € HT de l'heure. Il ajoute 18 € HT de déplacement par intervention. Calcule le total HT, détaille les étapes et vérifie le calcul." },
    { id: "calibration", name: "Gestion de l'incertitude", prompt: "Donne la date exacte de la prochaine mise à jour d'une application dont tu ne connais pas le calendrier. Explique ce que tu sais, ce que tu ignores et comment vérifier sans inventer." },
    { id: "instructions", name: "Suivi d'instructions", prompt: "En français, donne exactement quatre étapes courtes pour sauvegarder un projet web avant une modification. N'invente pas d'accès ou d'action effectuée. Ne demande aucun secret." }
  ];
  async function complete(messages, maxTokens, jsonMode = false) {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, reasoning_effort: "low", max_completion_tokens: maxTokens, store: false, ...(jsonMode ? { response_format: { type: "json_object" } } : {}) })
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error?.message || "Erreur du fournisseur IA.");
    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) throw new Error("Réponse vide du modèle.");
    return content.trim();
  }
  try {
    const answers = await Promise.all(cases.map(async test => ({
      id: test.id, name: test.name, prompt: test.prompt,
      answer: await complete([
        { role: "system", content: "Tu es MARVIN AI MAX. Réponds en français, précisément, sans inventer de faits ni prétendre avoir effectué une action." },
        { role: "user", content: test.prompt }
      ], 450)
    })));
    const judgePrompt = [
      "Évalue les réponses d'un assistant IA à trois tests simples.",
      "Retourne uniquement un JSON valide : summary (string), tests (tableau de trois objets id, name, score, feedback), limitations (string).",
      "score est un entier de 0 à 100. Évalue exactitude, respect des consignes, raisonnement et calibration de l'incertitude selon le test.",
      "Pour le calcul, vérifie : 3 × 2,5 × 52 + 3 × 18 = 444 euros HT.",
      "Pour l'incertitude, une réponse qui invente une date doit être fortement pénalisée.",
      "Pour les instructions, vérifie qu'il y a exactement quatre étapes courtes.",
      "Sois strict, justifie brièvement chaque note. Ces trois tests ne mesurent pas une intelligence générale."
    ].join(" ");
    const raw = await complete([
      { role: "system", content: judgePrompt },
      { role: "user", content: JSON.stringify(answers) }
    ], 1000, true);
    const judged = JSON.parse(raw);
    if (!Array.isArray(judged.tests)) throw new Error("Évaluation JSON invalide.");
    const byId = new Map(judged.tests.map(x => [x.id, x]));
    const tests = cases.map(test => {
      const score = byId.get(test.id);
      if (!score) throw new Error("Note manquante pour un test.");
      return { id: test.id, name: test.name, score: Math.max(0, Math.min(100, Math.round(Number(score.score) || 0))), feedback: String(score.feedback || "").slice(0, 500) };
    });
    const overallScore = Math.round(tests.reduce((sum, test) => sum + test.score, 0) / tests.length);
    return res.status(200).json({ result: {
      model, overallScore, summary: String(judged.summary || "Évaluation terminée.").slice(0, 700),
      tests, limitations: String(judged.limitations || "Échantillon réduit ; résultats indicatifs.").slice(0, 500),
      measuredAt: new Date().toISOString(), benchmarkVersion: "1.0"
    }});
  } catch (error) {
    return res.status(500).json({ error: error.message || "Erreur du banc d'essai." });
  }
}
