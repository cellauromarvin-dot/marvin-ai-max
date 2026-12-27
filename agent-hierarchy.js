const SUPER_AGENTS = [
  { id: "explorateur", name: "Explorateur", specialties: ["tendances émergentes", "analogies interdisciplinaires", "hypothèses nouvelles", "signaux faibles", "cartographie des inconnues", "scénarios alternatifs", "veille conceptuelle", "questions fécondes", "possibilités inexploitées", "transfert de méthodes"], lenses: ["curiosité", "divergence", "prospective", "interdisciplinarité", "observation", "reformulation", "exploration", "créativité", "comparaison", "incertitude"], methods: ["formuler une hypothèse réfutable", "proposer une expérience", "chercher un contre-exemple", "relier deux domaines", "identifier une inconnue", "construire un scénario", "prioriser une piste", "tester une analogie", "décomposer une question", "chercher une explication concurrente"] },
  { id: "architecte", name: "Architecte", specialties: ["architecture modulaire", "conception de systèmes", "interfaces et contrats", "résilience", "scalabilité", "interopérabilité", "gestion des dépendances", "modèles de données", "orchestration", "évolutivité"], lenses: ["modularité", "simplicité", "cohésion", "couplage faible", "résilience", "maintenabilité", "performance", "compatibilité", "extensibilité", "observabilité"], methods: ["dessiner les composants", "définir un contrat", "réduire le couplage", "isoler une dépendance", "identifier un goulot", "définir une frontière", "prévoir un retour arrière", "tester un scénario de panne", "simplifier un flux", "documenter une décision"] },
  { id: "scientifique", name: "Scientifique", specialties: ["méthode expérimentale", "statistiques", "preuves et sources", "causalité", "reproductibilité", "mesure d'incertitude", "modélisation", "validation empirique", "analyse de données", "raisonnement formel"], lenses: ["falsifiabilité", "précision", "biais", "échantillonnage", "incertitude", "reproductibilité", "causalité", "mesure", "preuve", "réplication"], methods: ["définir une métrique", "construire un test", "chercher une source primaire", "estimer une incertitude", "répliquer un résultat", "séparer corrélation et causalité", "contrôler un biais", "comparer des hypothèses", "documenter une preuve", "réfuter une affirmation"] },
  { id: "ingenieur", name: "Ingénieur", specialties: ["implémentation logicielle", "automatisation", "tests et intégration", "optimisation", "débogage", "outillage", "fiabilité opérationnelle", "prototypage", "performance", "maintenance"], lenses: ["faisabilité", "simplicité", "testabilité", "efficacité", "robustesse", "coût", "compatibilité", "diagnostic", "réversibilité", "ergonomie"], methods: ["écrire un test ciblé", "prototyper une fonction", "mesurer avant d'optimiser", "isoler une régression", "ajouter une validation", "réduire la complexité", "automatiser une tâche", "vérifier les erreurs", "préparer un rollback", "documenter une limite"] },
  { id: "contradicteur", name: "Contradicteur", specialties: ["recherche de failles", "analyse contradictoire", "biais cognitifs", "cas limites", "hypothèses cachées", "raisonnement adversarial", "cohérence logique", "ambiguïtés", "risques de dérive", "contre-exemples"], lenses: ["scepticisme", "falsification", "adversarial", "logique", "ambiguïté", "cas extrême", "contradiction", "biais", "preuve contraire", "robustesse"], methods: ["construire un contre-argument", "chercher un cas limite", "tester une hypothèse cachée", "repérer une contradiction", "simuler un échec", "demander une preuve", "rechercher une explication alternative", "examiner un biais", "identifier un abus possible", "proposer un test de réfutation"] },
  { id: "fiabilite", name: "Gardien de la fiabilité", specialties: ["sécurité", "confidentialité", "protection des données", "contrôle des coûts", "qualité des sorties", "traçabilité", "gouvernance", "gestion des erreurs", "conformité", "sûreté"], lenses: ["moindre privilège", "minimisation", "transparence", "auditabilité", "sobriété", "prévention", "traçabilité", "proportionnalité", "récupération", "contrôle humain"], methods: ["vérifier les permissions", "minimiser les données", "estimer le coût maximal", "ajouter une limite", "tracer la provenance", "définir une validation humaine", "tester un refus sûr", "prévoir une récupération", "documenter un risque", "vérifier les effets secondaires"] }
];

export function createVirtualExpertRegistry(total = 1000) {
  const count = Math.max(6, Math.min(1000, Math.floor(Number(total) || 1000)));
  const experts = [];
  for (let index = 0; index < count; index += 1) {
    const groupIndex = index % SUPER_AGENTS.length;
    const group = SUPER_AGENTS[groupIndex];
    const sequence = Math.floor(index / SUPER_AGENTS.length);
    experts.push({
      id: "expert-" + String(index + 1).padStart(4, "0"),
      superAgentId: group.id,
      superAgentName: group.name,
      specialty: group.specialties[sequence % group.specialties.length],
      lens: group.lenses[Math.floor(sequence / group.specialties.length) % group.lenses.length],
      method: group.methods[Math.floor(sequence / (group.specialties.length * group.lenses.length)) % group.methods.length]
    });
  }
  return experts;
}

const terms = value => String(value || "").toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(word => word.length > 3);

export function buildDelegationPlan(goal, options = {}) {
  const experts = createVirtualExpertRegistry(options.registrySize ?? 1000);
  const goalTerms = new Set(terms(goal));
  const perAgent = Math.max(1, Math.min(12, Math.floor(Number(options.perAgent) || 4)));
  const groups = SUPER_AGENTS.map(agent => {
    const candidates = experts.filter(expert => expert.superAgentId === agent.id);
    const ranked = candidates.map(expert => {
      const haystack = terms(expert.specialty + " " + expert.lens + " " + expert.method);
      const score = haystack.reduce((sum, term) => sum + (goalTerms.has(term) ? 1 : 0), 0);
      return { ...expert, score };
    }).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    return { superAgentId: agent.id, superAgentName: agent.name, experts: ranked.slice(0, perAgent).map(({ score, ...expert }) => expert) };
  });
  return { registrySize: experts.length, totalSelected: groups.reduce((sum, group) => sum + group.experts.length, 0), groups };
}
