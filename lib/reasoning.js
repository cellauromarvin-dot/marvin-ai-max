const STOP = new Set(["avec","dans","pour","mais","quoi","quel","quelle","comment","que","qui","les","des","une","un","mon","ma","mes","sur","est","sont","etre","avoir","fait","faire","aux","leur","leurs","son","sa","ses","pas","plus","moins","tout","tous","the","and","for","with","from","this","that"]);
const RISK_PATTERNS = [
  { pattern: /\b(payer|achat|acheter|abonnement|facture|budget|argent|depense|dépense|prix|investir|investissement)\b/i, label: "Coût ou engagement financier : vérifier le prix et obtenir une validation." },
  { pattern: /\b(supprimer|effacer|detruire|détruire|ecraser|écraser|remplacer|migration)\b/i, label: "Modification potentiellement irréversible : prévoir une sauvegarde et une confirmation." },
  { pattern: /\b(envoyer|publier|partager|contacter|email|courriel|message)\b/i, label: "Communication externe : relire le contenu et demander une validation avant envoi." },
  { pattern: /\b(mot de passe|cle secrete|clé secrète|token|api key|identifiant)\b/i, label: "Donnée sensible : ne jamais l'inscrire dans le plan ni dans les journaux." },
  { pattern: /\b(deployer|déployer|production|serveur|mise en ligne|github)\b/i, label: "Changement technique : tester sur une branche et vérifier le retour arrière." }
];
function clean(value) { return String(value ?? "").replace(/\s+/g, " ").trim(); }
function splitTasks(text) {
  return String(text ?? "").split(/\n+|(?<=[.!?])\s+(?=[A-ZÀ-Ü0-9•-])/u)
    .map(x => clean(x.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "")))
    .filter(x => x.length > 3);
}
export function createPlan({ goal, context = "", maxSteps = 7 } = {}) {
  const objective = clean(goal);
  if (!objective) throw new TypeError("Un objectif est nécessaire pour créer un plan.");
  const safeMax = Math.max(1, Math.min(12, Number.isFinite(Number(maxSteps)) ? Math.floor(Number(maxSteps)) : 7));
  const details = clean(context);
  const assumptions = [];
  if (!details) assumptions.push("Aucun contexte complémentaire fourni : les étapes restent générales.");
  assumptions.push("Plan généré localement à partir du texte fourni ; aucune recherche externe ni vérification automatique.");
  const rawTasks = splitTasks(details);
  const steps = [];
  const add = (title, detail, check) => {
    if (steps.length < safeMax) steps.push({ id: "step-" + (steps.length + 1), title, detail, acceptance: check, status: "À faire" });
  };
  add("Préciser le résultat attendu", "Reformuler l'objectif en un résultat observable et définir ce qui est hors périmètre.", "L'objectif peut être vérifié sans interprétation.");
  if (rawTasks.length) {
    for (const task of rawTasks.slice(0, Math.max(0, safeMax - 3))) {
      add("Traiter : " + task.slice(0, 72), task, "Le point est traité et une preuve ou un résultat est conservé.");
    }
  } else {
    add("Rassembler les informations utiles", "Lister les données, ressources, contraintes et personnes nécessaires avant de commencer.", "Les informations manquantes sont identifiées.");
    add("Découper le travail", "Séparer l'objectif en petites tâches ordonnées, avec une priorité et un responsable si nécessaire.", "Chaque tâche est assez petite pour être vérifiée.");
  }
  add("Vérifier les risques et les dépendances", "Contrôler les coûts, les données personnelles, les autorisations et les éléments qui doivent être disponibles avant d'avancer.", "Les risques sont documentés et les validations requises sont explicites.");
  add("Tester le résultat", "Comparer le résultat obtenu aux critères d'acceptation et corriger les écarts.", "Chaque critère d'acceptation est vérifié.");
  add("Valider avant toute action externe", "Demander une confirmation humaine avant tout achat, publication, envoi, suppression ou déploiement.", "Aucune action externe n'est lancée sans accord explicite.");
  const risks = RISK_PATTERNS.filter(x => x.pattern.test(objective + " " + details)).map(x => x.label);
  if (!risks.length) risks.push("Aucun risque spécifique détecté par les règles locales ; cela ne garantit pas l'absence de risque.");
  return {
    goal: objective,
    context: details,
    generatedLocally: true,
    externalCalls: 0,
    assumptions,
    risks,
    steps,
    completionCriteria: ["Le résultat correspond à l'objectif.", "Les critères sont vérifiés.", "Les risques et décisions sont documentés.", "Les actions externes ont été validées par une personne."],
    limitations: ["Ce planificateur applique des règles et modèles simples ; il ne raisonne pas comme un grand modèle de langage.", "Il ne consulte pas Internet, ne modifie aucun fichier et n'exécute aucune étape."]
  };
}
if (typeof globalThis !== "undefined") globalThis.MARVIN_REASONING = { createPlan };
