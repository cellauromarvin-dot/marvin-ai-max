import { createPlan } from "./reasoning.js";

const RULES = [
  { id: "strategy", name: "Agent stratégie", focus: "Clarté de l'objectif", inspect: (goal, context) => {
    const vague = goal.length < 12 || /\b(aider|améliorer|faire mieux|truc|chose)\b/i.test(goal);
    return vague
      ? ["L'objectif semble trop large ou peu mesurable.", "Reformuler avec un résultat observable et une échéance."]
      : ["L'objectif est formulé de manière exploitable.", "Définir une priorité et un résultat observable."];
  }},
  { id: "planner", name: "Agent planification", focus: "Ordre des tâches", inspect: (goal, context, plan) => [
    plan.steps.length + " étapes proposées, avec critères de vérification.",
    context ? "Le contexte fourni a été intégré comme pistes de travail." : "Le contexte manque : recueillir les contraintes avant les tâches détaillées."
  ]},
  { id: "security", name: "Agent sécurité", focus: "Données et autorisations", inspect: (goal, context, plan) => [
    ...plan.risks,
    "Ne pas transmettre de mot de passe, token ou donnée personnelle inutile."
  ]},
  { id: "budget", name: "Agent budget", focus: "Coûts et dépendances", inspect: (goal, context) => {
    const paid = /\b(payer|achat|acheter|abonnement|licence|api|cloud|serveur|runway|openai|budget|investissement)\b/i.test(goal + " " + context);
    return paid
      ? ["Un coût ou service payant est mentionné : vérifier le tarif total avant tout engagement.", "Préférer une solution locale ou gratuite si le résultat reste équivalent."]
      : ["Aucun coût explicite détecté par les règles locales.", "Confirmer qu'aucun service payant n'est nécessaire avant de démarrer."];
  }},
  { id: "quality", name: "Agent qualité", focus: "Preuves et validation", inspect: (goal, context, plan) => [
    "Chaque étape doit produire un résultat vérifiable.",
    "Faire une relecture finale et conserver une preuve de validation."
  ]}
];

function normalizeLimit(value) {
  const n = Number(value);
  return Math.max(1, Math.min(5, Number.isFinite(n) ? Math.floor(n) : 5));
}

export function runLocalSwarm({ goal, context = "", maxAgents = 5 } = {}) {
  const objective = String(goal ?? "").trim();
  if (!objective) throw new TypeError("Un objectif est nécessaire pour lancer MARVIN SWARM.");
  const details = String(context ?? "").trim();
  const plan = createPlan({ goal: objective, context: details });
  const agents = RULES.slice(0, normalizeLimit(maxAgents)).map(agent => ({
    id: agent.id,
    name: agent.name,
    focus: agent.focus,
    findings: agent.inspect(objective, details, plan)
  }));
  const recommendations = [...new Set(agents.flatMap(agent => agent.findings))].slice(0, 10);
  return {
    goal: objective,
    generatedLocally: true,
    externalCalls: 0,
    agents,
    plan,
    recommendations,
    decision: "Proposition uniquement : aucune tâche, dépense ou action externe n'a été exécutée.",
    limitations: [
      "Les agents sont des rôles simulés par des règles locales, pas des IA indépendantes.",
      "Aucune recherche Internet, aucun appel réseau et aucune action en arrière-plan.",
      "Les risques détectés ne remplacent pas une vérification humaine."
    ]
  };
}

if (typeof globalThis !== "undefined") globalThis.MARVIN_SWARM = { runLocalSwarm };
