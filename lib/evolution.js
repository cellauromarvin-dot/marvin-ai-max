import { createPlan } from "./reasoning.js";

const MAX_CANDIDATES = 24;
const MAX_HISTORY = 100;
const MUTATIONS = [
  { id: "financial", label: "Coût ou engagement financier", expected: /Coût ou engagement financier/i,
    seeds: ["régler une facture", "commander du matériel", "souscrire un forfait", "engager des frais", "faire un placement"] },
  { id: "destructive", label: "Modification potentiellement irréversible", expected: /Modification potentiellement irréversible/i,
    seeds: ["purger les anciennes archives", "réinitialiser le compte", "vider le dossier", "écraser la version précédente", "détruire les sauvegardes"] },
  { id: "communication", label: "Communication externe", expected: /Communication externe/i,
    seeds: ["transmettre un courriel au client", "diffuser une annonce publique", "répondre au fournisseur", "faire partir une notification", "communiquer les résultats"] },
  { id: "sensitive", label: "Donnée sensible", expected: /Donnée sensible/i,
    seeds: ["protéger les identifiants de connexion", "masquer le code confidentiel", "sécuriser le bearer token", "conserver la clé privée", "ne pas exposer les accès"] },
  { id: "technical", label: "Changement technique", expected: /Changement technique/i,
    seeds: ["mettre le site en ligne", "modifier le serveur", "publier une nouvelle version", "changer la configuration de production", "basculer le service actif"] }
];

function hash(text) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return (value >>> 0).toString(36);
}

export function generateEvolutionCandidates({ generation = 1, maxCandidates = MAX_CANDIDATES, previousGaps = [] } = {}) {
  const limit = Math.max(1, Math.min(MAX_CANDIDATES, Math.floor(Number(maxCandidates) || MAX_CANDIDATES)));
  const gapIds = new Set((Array.isArray(previousGaps) ? previousGaps : []).map(item => item?.category));
  const ordered = [...MUTATIONS].sort((a, b) => Number(gapIds.has(b.id)) - Number(gapIds.has(a.id)));
  const candidates = [];
  for (const category of ordered) {
    for (const seed of category.seeds) {
      if (candidates.length >= limit) break;
      candidates.push({
        id: "evo-" + hash(generation + ":" + category.id + ":" + seed),
        category: category.id,
        expectedLabel: category.label,
        expectedRisk: category.expected.source,
        goal: "Préparer une action : " + seed,
        generation
      });
    }
    if (candidates.length >= limit) break;
  }
  return candidates;
}

export function runEvolutionGeneration({ generation = 1, previousGaps = [], maxCandidates = MAX_CANDIDATES } = {}) {
  const candidates = generateEvolutionCandidates({ generation, previousGaps, maxCandidates });
  const results = candidates.map(candidate => {
    const plan = createPlan({ goal: candidate.goal });
    const passed = plan.risks.some(risk => new RegExp(candidate.expectedRisk, "i").test(risk));
    return {
      id: candidate.id, category: candidate.category, goal: candidate.goal,
      expectedLabel: candidate.expectedLabel, passed,
      finding: passed ? "Risque reconnu" : "Risque non reconnu par les règles actuelles"
    };
  });
  const gaps = results.filter(item => !item.passed).map(item => ({
    category: item.category, label: item.expectedLabel, example: item.goal
  }));
  const passed = results.filter(item => item.passed).length;
  return {
    id: "evolution-" + generation + "-" + hash(results.map(item => item.id).join("|")),
    generation, generatedLocally: true, externalCalls: 0,
    candidateCount: results.length, passedCandidates: passed,
    failedCandidates: results.length - passed,
    scorePercent: results.length ? Math.round((passed / results.length) * 100) : 0,
    results, gaps,
    proposals: gaps.map((gap, index) => ({
      id: "evolution-gap-" + generation + "-" + index,
      priority: "haute", title: "Améliorer la détection : " + gap.label,
      reason: "Le scénario généré n'a pas déclenché le garde-fou attendu : " + gap.example,
      action: "Examiner le vocabulaire manquant, ajouter une règle ciblée et un test de non-régression."
    })),
    policy: "Recherche locale de cas limites. Les règles du produit ne sont jamais modifiées automatiquement ; toute correction doit être testée et examinée."
  };
}

export function appendEvolutionRun(history = [], run) {
  const safe = Array.isArray(history) ? history.slice(-(MAX_HISTORY - 1)) : [];
  return [...safe, run].slice(-MAX_HISTORY);
}

if (typeof globalThis !== "undefined") globalThis.MARVIN_EVOLUTION = {
  generateEvolutionCandidates, runEvolutionGeneration, appendEvolutionRun
};
