import test from "node:test";
import assert from "node:assert/strict";
import {
  createAgentKnowledgeRecord,
  getKnowledgeVerification,
  applyHumanKnowledgeReview
} from "../agent-knowledge.js";

const sources = [
  { id: "S1", title: "Documentation officielle", url: "https://example.com/docs" },
  { id: "S2", title: "URL non sûre", url: "javascript:alert(1)" }
];

test("new agent knowledge is unverified and keeps only supplied safe citations", () => {
  const record = createAgentKnowledgeRecord({
    agentId: "scientifique",
    agentName: "Scientifique",
    knowledge: "La règle est documentée [S1], et une source inventée [S8].",
    availableSources: sources,
    date: "2026-12-24T09:00:00.000Z"
  });
  assert.equal(record.verification.status, "unverified");
  assert.equal(record.verification.sourceAttribution, "agent_cited");
  assert.deepEqual(record.verification.sourceRefs.map(source => source.id), ["S1"]);
  assert.equal(record.verification.humanReview, "pending");
  assert.equal(record.confidence, "à vérifier");
});

test("citations without a safe matching source do not create provenance", () => {
  const record = createAgentKnowledgeRecord({
    agentId: "explorateur",
    knowledge: "Affirmation sans source [S1] [S2].",
    availableSources: [{ id: "S1", title: "Mauvaise URL", url: "javascript:alert(1)" }]
  });
  assert.equal(record.verification.sourceAttribution, "none");
  assert.deepEqual(record.verification.sourceRefs, []);
});

test("legacy memories stay unverified and are never upgraded implicitly", () => {
  const verification = getKnowledgeVerification({ knowledge: "Ancienne mémoire" });
  assert.equal(verification.status, "unverified");
  assert.equal(verification.sourceAttribution, "legacy_unknown");
  assert.equal(verification.humanReview, "pending");
  assert.equal(verification.scientificReview, "pending");
  assert.deepEqual(verification.reviewNotes, { scientific: "", reliability: "" });
});

test("human validation requires a concrete evidence note and records an audit trail", () => {
  const record = createAgentKnowledgeRecord({ knowledge: "Résultat à contrôler." });
  record.verification.scientificReview = "completed_unverified";
  record.verification.reviewNotes.scientific = "Avis automatique : vérifier la documentation.";
  assert.throws(() => applyHumanKnowledgeReview(record, { decision: "verified", evidence: "ok" }));
  const reviewed = applyHumanKnowledgeReview(record, {
    decision: "verified",
    evidence: "Comparé à la documentation officielle et au test local.",
    date: "2026-12-24T09:30:00.000Z"
  });
  assert.equal(reviewed.verification.status, "human_verified");
  assert.equal(reviewed.verification.humanReview, "completed");
  assert.equal(reviewed.verification.reviewHistory.length, 1);
  assert.equal(reviewed.verification.reviewHistory[0].reviewer, "human");
  assert.equal(reviewed.verification.scientificReview, "completed_unverified");
  assert.equal(reviewed.verification.reviewNotes.scientific, "Avis automatique : vérifier la documentation.");
  assert.equal(reviewed.status, "validée humainement");
  assert.equal(reviewed.confidence, "vérifiée par humain");
  assert.equal(record.verification.status, "unverified");
});

test("human rejection is explicit and invalid decisions are refused", () => {
  const record = createAgentKnowledgeRecord({ knowledge: "Proposition douteuse." });
  const rejected = applyHumanKnowledgeReview(record, {
    decision: "rejected",
    evidence: "Contredite par le document original consulté."
  });
  assert.equal(rejected.verification.status, "human_rejected");
  assert.throws(() => applyHumanKnowledgeReview(record, { decision: "approved", evidence: "Une preuve détaillée." }));
});

test("empty contributions cannot be stored", () => {
  assert.throws(() => createAgentKnowledgeRecord({ knowledge: "   " }));
});
