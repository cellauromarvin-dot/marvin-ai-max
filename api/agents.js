import { isAuthorized } from "../lib/auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "https://cellauromarvin-dot.github.io");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
  if (!process.env.MARVIN_API_ACCESS_TOKEN) {
    return res.status(503).json({ error: "MARVIN_API_ACCESS_TOKEN n'est pas configuré sur le serveur." });
  }
  if (!isAuthorized(req)) return res.status(401).json({ error: "Jeton d'accès MARVIN invalide." });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(503).json({ error: "OPENAI_API_KEY n'est pas configurée sur le serveur." });

  try {
    const input = req.body || {};
    const clip = (v, n) => String(v || "").slice(0, n);
    const goal = clip(input.goal, 1800);
    if (!goal.trim()) return res.status(400).json({ error: "Objectif manquant." });
    const context = JSON.stringify({
      projects: Array.isArray(input.projects) ? input.projects.slice(0, 5) : [],
      memories: Array.isArray(input.memories) ? input.memories.slice(0, 5) : [],
      recentMissions: Array.isArray(input.recentMissions) ? input.recentMissions.slice(0, 5) : []
    }).slice(0, 7000);
    const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";
    async function ask(role, prompt, maxTokens = 650) {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: "Tu es un agent spécialisé du laboratoire MARVIN AI MAX. Travaille en français. Sois précis, contradictoire si nécessaire, et n'invente pas de faits. Ne demande jamais de secret. Ne réalise aucune action externe. Distingue faits, hypothèses et propositions." },
            { role: "user", content: "Objectif : " + goal + "\nContexte : " + context + "\n\nTa mission : " + prompt }
          ],
          temperature: 0.65,
          max_tokens: maxTokens
        })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || "Échec d'un agent IA.");
      const text = body.choices?.[0]?.message?.content;
      if (typeof text !== "string" || !text.trim()) throw new Error("Un agent n'a pas fourni de réponse.");
      return text;
    }

    const roles = [
      ["Architecte", "Analyse l'architecture actuelle d'une petite application web personnelle. Identifie les trois améliorations techniques les plus utiles. Pour chacune : raison, difficulté, test."],
      ["Chercheur", "Explore des pistes de capacités nouvelles réalistes pour un assistant personnel. Propose des expériences vérifiables, sans prétendre avoir fait de recherche web."],
      ["Ingénieur qualité", "Cherche les risques, bugs probables, problèmes de confidentialité, coût et fiabilité. Donne des tests de non-régression."],
      ["Product designer", "Imagine des usages simples et concrets qui rendent l'assistant plus utile sur iPhone. Priorise selon impact et effort."]
    ];
    const initial = await Promise.all(roles.map(async ([name, prompt]) => ({ name, notes: await ask(name, prompt) })));
    const debate = await ask("Critique", "Voici les propositions des quatre agents :\n" + initial.map(x => "## " + x.name + "\n" + x.notes).join("\n\n") + "\n\nChallenge les idées faibles, repère les contradictions, les risques et les éléments non prouvés. Classe les meilleures pistes. Ne rédige pas encore le plan final.", 850);
    const final = await ask("Modérateur", "Synthétise les travaux des agents et la critique ci-dessous en un plan de 3 à 5 améliorations maximum. Pour chaque amélioration : objectif, étapes concrètes, dépendances, risque, test d'acceptation et estimation d'effort. Sépare les faits observés des hypothèses. Termine par une première action sûre et réalisable. Aucune modification du dépôt ni dépense n'est autorisée par cette réponse.\n\nTravaux :\n" + initial.map(x => "## " + x.name + "\n" + x.notes).join("\n\n") + "\n\nCritique croisée :\n" + debate, 1100);
    const report = "CONSEIL MULTI-AGENTS — " + new Date().toISOString() + "\n\n" +
      initial.map(x => "AGENT " + x.name.toUpperCase() + "\n" + x.notes).join("\n\n") +
      "\n\nCRITIQUE CROISÉE\n" + debate + "\n\nPLAN DE SYNTHÈSE\n" + final;
    return res.status(200).json({ report, roles: 6, rounds: 2, reviewRequired: true });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Erreur interne du conseil multi-agents." });
  }
}
