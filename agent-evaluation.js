const REQUIRED_AGENT_IDS = Object.freeze(["explorateur","architecte","scientifique","ingenieur","contradicteur","fiabilite"]);
const EXPECTED_EVENT_COUNTS = Object.freeze({ initial: 6, scientific_review: 1, reliability_review: 1, revision: 6 });
function countBy(items, key) {
  const counts = new Map();
  for (const item of items) {
    const value = String(item?.[key] || "");
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return counts;
}
function hasOnePerAgent(items) {
  const counts = countBy(items, "agentId");
  return REQUIRED_AGENT_IDS.every(id => counts.get(id) === 1) && counts.size === 6;
}
/**
 * Deterministic structural quality gate for one six-agent roundtable cycle.
 * It checks completeness and traceability, not truth or intelligence.
 * A pass means ready for human review, never verified or approved.
 */
export function evaluateCouncilCycle({
  cycleId, roles = [], initialBoard = [], revisedBoard = [],
  scientificReview = null, reliabilityReview = null,
  debatePlan = [], blackboardState = {}
} = {}) {
  const issues = [];
  const warnings = [];
  const addIssue = (code, detail) => issues.push({ code, detail });
  if (!String(cycleId || "").trim()) addIssue("missing_cycle_id", "Identifiant de cycle absent.");

  const roleIds = roles.map(role => String(role?.id || ""));
  const roleSetValid = roleIds.length === 6 && new Set(roleIds).size === 6 &&
    REQUIRED_AGENT_IDS.every(id => roleIds.includes(id));
  if (!roleSetValid) addIssue("invalid_role_roster", "Les six rôles attendus doivent être présents exactement une fois.");

  if (!hasOnePerAgent(initialBoard) || initialBoard.some(item => !String(item?.knowledge || "").trim()))
    addIssue("incomplete_initial_board", "Le tableau initial doit contenir une contribution non vide par agent.");
  if (!hasOnePerAgent(revisedBoard) || revisedBoard.some(item => !String(item?.knowledge || "").trim()))
    addIssue("incomplete_revised_board", "Le tableau révisé doit contenir une contribution non vide par agent.");

  if (!String(scientificReview?.knowledge || "").trim())
    addIssue("missing_scientific_review", "La revue scientifique est absente ou vide.");
  if (!String(reliabilityReview?.knowledge || "").trim())
    addIssue("missing_reliability_review", "La revue fiabilité est absente ou vide.");

  const planValid = debatePlan.length === 6 && REQUIRED_AGENT_IDS.every(agentId => {
    const turns = debatePlan.filter(turn => turn?.agentId === agentId);
    if (turns.length !== 1) return false;
    const peers = turns[0].peerIds;
    return Array.isArray(peers) && peers.length === 5 && new Set(peers).size === 5 &&
      !peers.includes(agentId) && REQUIRED_AGENT_IDS.every(id => id === agentId || peers.includes(id));
  });
  if (!planValid) addIssue("invalid_peer_coverage", "Chaque agent doit recevoir exactement les cinq contributions des pairs.");

  const allEntries = Array.isArray(blackboardState?.entries) ? blackboardState.entries : [];
  const entries = allEntries.filter(entry => entry?.cycleId === cycleId);
  const eventCounts = countBy(entries, "type");
  for (const [type, expected] of Object.entries(EXPECTED_EVENT_COUNTS)) {
    if (eventCounts.get(type) !== expected)
      addIssue("blackboard_event_count_" + type, "Le journal doit contenir " + expected + " événement(s) de type " + type + ".");
  }
  if (entries.length !== 14) addIssue("blackboard_event_total", "Un cycle complet doit tracer 14 événements.");

  const initialEvents = entries.filter(entry => entry.type === "initial");
  const scientificEvents = entries.filter(entry => entry.type === "scientific_review");
  const reliabilityEvents = entries.filter(entry => entry.type === "reliability_review");
  const revisionEvents = entries.filter(entry => entry.type === "revision");
  if (!hasOnePerAgent(initialEvents)) addIssue("blackboard_initial_coverage", "Le journal doit tracer une contribution initiale par agent.");
  if (!hasOnePerAgent(revisionEvents)) addIssue("blackboard_revision_coverage", "Le journal doit tracer une révision par agent.");
  const reviewerAttributionValid = scientificEvents.length === 1 &&
    scientificEvents[0].agentId === "scientifique" &&
    reliabilityEvents.length === 1 && reliabilityEvents[0].agentId === "fiabilite";
  if (!reviewerAttributionValid)
    addIssue("invalid_review_attribution", "Les revues doivent être attribuées au Scientifique et au Gardien de la fiabilité.");

  const initialIds = new Map(initialEvents.map(entry => [entry.agentId, entry.id]));
  for (const revision of revisionEvents) {
    if (initialIds.get(revision.agentId) !== revision.supersedes)
      addIssue("broken_revision_link", "Une révision ne référence pas la contribution initiale de son agent.");
  }

  const seenIds = new Set();
  let previousVersion = 0;
  let versionsMonotonic = true;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!entry?.id || seenIds.has(entry.id)) addIssue("duplicate_or_missing_event_id", "Identifiant d'événement absent ou dupliqué.");
    seenIds.add(entry?.id);
    if (!Number.isSafeInteger(entry?.version) || entry.version < 1) {
      addIssue("invalid_event_version", "Version d'événement invalide.");
      versionsMonotonic = false;
    } else if (entry.version <= previousVersion) {
      addIssue("non_monotonic_event_version", "Les versions du journal doivent être strictement croissantes.");
      versionsMonotonic = false;
    } else {
      previousVersion = entry.version;
    }
    if (index > 0 && entry.previousEntryId !== entries[index - 1].id)
      addIssue("broken_event_chain", "Le lien vers l'événement précédent est rompu.");
    if (entry.verificationStatus !== "unverified")
      addIssue("unsafe_verification_promotion", "Un événement du modèle ne doit pas être promu automatiquement.");
    if (!String(entry.content || "").trim()) addIssue("empty_blackboard_event", "Un événement du journal est vide.");
    if (Array.isArray(entry.sourceRefs) && entry.sourceRefs.length > 8)
      warnings.push({ code: "source_limit_exceeded", detail: "Une entrée dépasse la limite de huit sources." });
  }

  const checks = [
    Boolean(String(cycleId || "").trim()), roleSetValid,
    hasOnePerAgent(initialBoard) && initialBoard.every(item => String(item?.knowledge || "").trim()),
    hasOnePerAgent(revisedBoard) && revisedBoard.every(item => String(item?.knowledge || "").trim()),
    Boolean(String(scientificReview?.knowledge || "").trim()),
    Boolean(String(reliabilityReview?.knowledge || "").trim()), planValid,
    entries.length === 14, hasOnePerAgent(initialEvents) && hasOnePerAgent(revisionEvents),
    reviewerAttributionValid, versionsMonotonic,
    !issues.some(issue => issue.code.startsWith("broken_") || issue.code.startsWith("unsafe_"))
  ];
  const passedChecks = checks.filter(Boolean).length;
  return {
    cycleId: String(cycleId || ""),
    status: issues.length ? "blocked" : "ready_for_human_review",
    structuralScore: Math.round(passedChecks / checks.length * 100),
    passedChecks, totalChecks: checks.length, eventCount: entries.length,
    eventCounts: Object.fromEntries(eventCounts), issues, warnings,
    claimsVerified: false, humanApprovalRequired: true
  };
}
export const REQUIRED_COUNCIL_AGENT_IDS = REQUIRED_AGENT_IDS.slice();
