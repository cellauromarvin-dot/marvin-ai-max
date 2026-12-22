import { runLocalEvaluation } from "./lab.js";
import { runEvolutionGeneration } from "./evolution.js";

const MAX_RECORDS = 5000;
const MAX_TEXT = 4000;
const SECRET_PATTERN = /(?:api[_ -]?key|token|password|mot de passe|secret)\s*[:=]\s*\S+/i;

function clean(value, max = MAX_TEXT) {
  return String(value ?? "").replace(/\u0000/g, "").trim().slice(0, max);
}

export function createLearningRecord({ category, observation, correction = "", question = "", answer = "", source = "user", confirmed = false } = {}) {
  const allowed = new Set(["incorrect", "incomplete", "outdated", "useful", "test_failure"]);
  if (!allowed.has(category)) throw new TypeError("Catégorie de retour invalide.");
  const fields = [observation, correction, question, answer].map(value => clean(value));
  if (!fields[0]) throw new TypeError("Une observation est nécessaire.");
  if (fields.some(value => SECRET_PATTERN.test(value))) throw new TypeError("Le retour semble contenir un secret. Retire les clés, jetons et mots de passe avant de l'enregistrer.");
  return {
    id: "learn-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
    category, observation: fields[0], correction: fields[1], question: fields[2], answer: fields[3],
    source: ["user", "lab", "local", "remote"].includes(source) ? source : "user",
    confirmed: confirmed === true, status: "à analyser", createdAt: new Date().toISOString()
  };
}

export function analyzeLearning(records = []) {
  const items = (Array.isArray(records) ? records : []).filter(item => item && typeof item === "object");
  const counts = { incorrect: 0, incomplete: 0, outdated: 0, useful: 0, test_failure: 0 };
  for (const item of items) if (Object.hasOwn(counts, item.category)) counts[item.category]++;
  const unresolved = items.filter(item => item.status !== "traité" && item.category !== "useful");
  const themes = new Map();
  for (const item of unresolved) {
    const key = clean(item.observation, 120).toLocaleLowerCase("fr");
    if (key) themes.set(key, (themes.get(key) || 0) + 1);
  }
  return {
    total: items.length, counts, unresolved: unresolved.length,
    repeatedIssues: [...themes].filter(([, count]) => count > 1).map(([theme, count]) => ({ theme, count })).slice(0, 20),
    latest: items.slice(-10).reverse(),
    limitations: ["Les retours sont des signaux à vérifier, pas une preuve qu'une réponse est fausse.", "L'analyse locale ne modifie pas les poids d'un modèle d'IA.", "Les retours ne doivent contenir aucun mot de passe, jeton ou donnée sensible."]
  };
}

export function runImprovementCycle({ feedback = [], previousRuns = [] } = {}) {
  const evaluation = runLocalEvaluation();
  const failures = evaluation.cases.flatMap(item => item.checks.filter(check => !check.passed).map(check => ({ scenario: item.id, check: check.id, label: check.label })));
  const feedbackSummary = analyzeLearning(feedback);
  const priorEvolution = Array.isArray(previousRuns) ? previousRuns.map(run => run?.evolution).filter(Boolean) : [];
  const previousGaps = priorEvolution.at(-1)?.gaps || [];
  const nextGeneration = priorEvolution.reduce((max, run) => Math.max(max, Number(run.generation) || 0), 0) + 1;
  const evolution = runEvolutionGeneration({ generation: nextGeneration, previousGaps });
  const recent = Array.isArray(previousRuns) ? previousRuns.slice(-19) : [];
  const scoreHistory = [...recent.map(run => Number(run.scorePercent)).filter(Number.isFinite), evaluation.scorePercent];
  const trend = scoreHistory.length > 1 ? scoreHistory.at(-1) - scoreHistory[0] : 0;
  const proposals = [];
  if (failures.length) {
    proposals.push({ id: "fix-regressions", priority: "haute", title: "Corriger les tests en échec", reason: failures.map(x => x.scenario + "/" + x.check).join(", "), action: "Créer une correction isolée, ajouter un test de non-régression et relancer le banc complet." });
  }
  if (feedbackSummary.unresolved) {
    proposals.push({ id: "review-feedback", priority: "normale", title: "Examiner les retours non traités", reason: feedbackSummary.unresolved + " retour(s) attendent une analyse.", action: "Comparer chaque retour à la réponse d'origine et confirmer la correction avant de modifier une règle." });
  }
  proposals.push(...evolution.proposals);
  if (!proposals.length) {
    proposals.push({ id: "expand-benchmarks", priority: "normale", title: "Élargir les tests de référence", reason: "Tous les tests actuels passent ; le banc fixe ne couvre pas assez de cas réels.", action: "Ajouter des scénarios difficiles, des cas limites et des tests de non-régression avant de toucher au comportement existant." });
  }
  return {
    id: "cycle-" + Date.now().toString(36),
    generatedLocally: true, externalCalls: 0, scorePercent: evaluation.scorePercent,
    passedChecks: evaluation.passedChecks, totalChecks: evaluation.totalChecks,
    failedCases: evaluation.failedCases, failures, feedbackSummary, evolution,
    trend, proposals, createdAt: new Date().toISOString(),
    policy: "Analyse et proposition automatiques uniquement. Aucun fichier, réglage, compte, service externe ou déploiement n'est modifié."
  };
}

export function appendLearningRecord(records = [], record) {
  const safe = Array.isArray(records) ? records.slice(-MAX_RECORDS + 1) : [];
  return [record, ...safe];
}

export const LEARNING_MAX_TEXT = MAX_TEXT;
if (typeof globalThis !== "undefined") globalThis.MARVIN_LEARNING = {
  createLearningRecord, analyzeLearning, runImprovementCycle, appendLearningRecord, LEARNING_MAX_TEXT
};
