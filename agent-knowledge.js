const MAX_KNOWLEDGE = 1800;
const MAX_SOURCE_TITLE = 180;
const MAX_SOURCE_URL = 1000;
const MAX_REVIEW_NOTE = 1200;

function boundedText(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function safeHttpUrl(value) {
  const url = boundedText(value, MAX_SOURCE_URL);
  return /^https?:\/\//i.test(url) ? url : "";
}

/**
 * Store a model contribution as unverified knowledge.
 * Only source keys explicitly supplied to the model can be retained.
 * A cited source is provenance, not proof that the claim is true.
 */
export function createAgentKnowledgeRecord({
  agentId,
  agentName,
  knowledge,
  date = new Date().toISOString(),
  availableSources = []
} = {}) {
  const content = boundedText(knowledge, MAX_KNOWLEDGE);
  if (!content) throw new Error("Une connaissance vide ne peut pas être enregistrée.");

  const sources = Array.isArray(availableSources) ? availableSources : [];
  const allowed = new Map();
  for (const source of sources.slice(0, 8)) {
    if (!source || typeof source !== "object") continue;
    const id = boundedText(source.id, 12);
    const url = safeHttpUrl(source.url);
    if (!/^S[1-8]$/.test(id) || !url) continue;
    allowed.set(id, {
      id,
      title: boundedText(source.title || "Source sans titre", MAX_SOURCE_TITLE),
      url
    });
  }

  const citedIds = [...new Set([...content.matchAll(/\[(S[1-8])\]/g)].map(match => match[1]))];
  const sourceRefs = citedIds.filter(id => allowed.has(id)).map(id => allowed.get(id));

  return {
    agentId: boundedText(agentId, 80),
    agentName: boundedText(agentName || "Agent", 80),
    knowledge: content,
    confidence: "à vérifier",
    date: boundedText(date, 40),
    status: "proposé",
    verification: {
      status: "unverified",
      sourceAttribution: sourceRefs.length ? "agent_cited" : "none",
      sourceRefs,
      scientificReview: "pending",
      reliabilityReview: "pending",
      reviewNotes: { scientific: "", reliability: "" },
      humanReview: "pending",
      reviewHistory: []
    }
  };
}

export function getKnowledgeVerification(record) {
  const value = record && typeof record === "object" ? record.verification : null;
  if (!value || typeof value !== "object") {
    return {
      status: "unverified",
      sourceAttribution: "legacy_unknown",
      sourceRefs: [],
      scientificReview: "pending",
      reliabilityReview: "pending",
      reviewNotes: { scientific: "", reliability: "" },
      humanReview: "pending",
      reviewHistory: []
    };
  }
  return {
    status: ["unverified", "human_verified", "human_rejected"].includes(value.status)
      ? value.status : "unverified",
    sourceAttribution: ["agent_cited", "none", "legacy_unknown"].includes(value.sourceAttribution)
      ? value.sourceAttribution : "legacy_unknown",
    sourceRefs: Array.isArray(value.sourceRefs) ? value.sourceRefs.slice(0, 8) : [],
    scientificReview: value.scientificReview === "completed_unverified" ? "completed_unverified" : "pending",
    reliabilityReview: value.reliabilityReview === "completed_unverified" ? "completed_unverified" : "pending",
    reviewNotes: {
      scientific: boundedText(value.reviewNotes?.scientific, 1200),
      reliability: boundedText(value.reviewNotes?.reliability, 1200)
    },
    humanReview: value.humanReview === "completed" ? "completed" : "pending",
    reviewHistory: Array.isArray(value.reviewHistory) ? value.reviewHistory.slice(-10) : []
  };
}

/**
 * Human decisions require a concrete evidence note and are kept in an audit trail.
 * Model-generated reviews cannot call this function on behalf of the user.
 */
export function applyHumanKnowledgeReview(record, {
  decision,
  evidence,
  date = new Date().toISOString()
} = {}) {
  if (!record || typeof record !== "object") throw new Error("Connaissance introuvable.");
  if (decision !== "verified" && decision !== "rejected") {
    throw new Error("Décision humaine inconnue.");
  }
  const note = boundedText(evidence, MAX_REVIEW_NOTE);
  if (note.length < 8) throw new Error("Décris une preuve ou une raison concrète (8 caractères minimum).");

  const verification = getKnowledgeVerification(record);
  const review = {
    reviewer: "human",
    decision,
    evidence: note,
    date: boundedText(date, 40)
  };
  return {
    ...record,
    confidence: decision === "verified" ? "vérifiée par humain" : "rejetée par humain",
    status: decision === "verified" ? "validée humainement" : "écartée humainement",
    verification: {
      ...verification,
      status: decision === "verified" ? "human_verified" : "human_rejected",
      humanReview: "completed",
      reviewHistory: [...verification.reviewHistory, review].slice(-10)
    }
  };
}
