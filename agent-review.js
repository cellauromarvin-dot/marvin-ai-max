const LABELS = { scientifique: "Scientifique — revue croisée", fiabilite: "Gardien de la fiabilité — arbitrage" };

export function buildReviewMessages({ phase, board = [], peerReview = "" }) {
  if (!Object.hasOwn(LABELS, phase)) throw new Error("Phase de revue inconnue.");
  const contributions = board.map((item, index) =>
    (index + 1) + ". " + String(item.agentName || "Agent") + " : " + String(item.knowledge || "").slice(0, 1800)
  ).join("\n\n");
  const scientific = phase === "scientifique";
  const system = scientific
    ? "Tu es le relecteur scientifique de MARVIN AI MAX. Examine sans complaisance les six contributions. Repère les affirmations sans preuve, contradictions et hypothèses cachées. Propose des vérifications concrètes et distingue faits, hypothèses et inconnues. Tu n'as exécuté aucun test. Rien ne devient automatiquement vrai."
    : "Tu es le gardien de la fiabilité de MARVIN AI MAX. Arbitre les risques, la confidentialité, la sécurité, les coûts et les conséquences. Utilise la revue scientifique comme avis contradictoire, pas comme preuve. Classe les propositions en prudentes, à vérifier ou à écarter provisoirement. Aucun fait ne doit être validé sans preuve et contrôle humain.";
  const user = "CONTRIBUTIONS DU CYCLE :\n" + (contributions || "Aucune contribution.") +
    (scientific ? "\n\nMISSION : fais une revue croisée précise et propose au moins trois vérifications concrètes si possible."
      : "\n\nREVUE SCIENTIFIQUE PRÉCÉDENTE :\n" + String(peerReview).slice(0, 5000) +
        "\n\nMISSION : rédige l'arbitrage final et les garde-fous avant toute réutilisation de ces connaissances.");
  return [{ role: "system", content: system }, { role: "user", content: user }];
}

export function buildReviewRecord(phase, content, date = new Date().toISOString()) {
  if (!Object.hasOwn(LABELS, phase)) throw new Error("Phase de revue inconnue.");
  const value = String(content || "").trim();
  if (!value) throw new Error("Une revue vide ne peut pas être enregistrée.");
  return { agentId: phase, agentName: LABELS[phase], knowledge: value.slice(0, 1800), confidence: "à vérifier", date, status: "revue proposée" };
}
