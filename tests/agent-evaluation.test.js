import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCouncilCycle, REQUIRED_COUNCIL_AGENT_IDS } from "../agent-evaluation.js";
import { buildRoundRobinPlan } from "../agent-debate.js";
const roles = REQUIRED_COUNCIL_AGENT_IDS.map(id => ({ id, name: id }));
const initialBoard = roles.map(role => ({ agentId: role.id, knowledge: "Contribution initiale de " + role.id }));
const revisedBoard = roles.map(role => ({ agentId: role.id, knowledge: "Contribution révisée de " + role.id }));
const debatePlan = buildRoundRobinPlan(roles);
function makeBlackboard() {
  const entries = [];
  const append = (type, agentId, supersedes = null) => {
    const version = entries.length + 1;
    entries.push({ id: "cycle-test:v" + version, version,
      previousEntryId: entries.at(-1)?.id || null, cycleId: "cycle-test",
      type, agentId, content: "Événement " + type + " de " + agentId,
      verificationStatus: "unverified", supersedes });
  };
  for (const role of roles) append("initial", role.id);
  append("scientific_review", "scientifique");
  append("reliability_review", "fiabilite");
  for (const role of roles) {
    const initial = entries.find(entry => entry.type === "initial" && entry.agentId === role.id);
    append("revision", role.id, initial.id);
  }
  return { version: entries.length, entries };
}
function validCycle(overrides = {}) {
  return { cycleId: "cycle-test", roles, initialBoard, revisedBoard,
    scientificReview: { knowledge: "Revue scientifique." },
    reliabilityReview: { knowledge: "Revue fiabilité." },
    debatePlan, blackboardState: makeBlackboard(), ...overrides };
}
test("complete roundtable receives structural pass, never factual approval", () => {
  const result = evaluateCouncilCycle(validCycle());
  assert.equal(result.status, "ready_for_human_review");
  assert.equal(result.structuralScore, 100);
  assert.equal(result.eventCount, 14);
  assert.equal(result.claimsVerified, false);
  assert.equal(result.humanApprovalRequired, true);
});
test("missing revision blocks the cycle", () => {
  const result = evaluateCouncilCycle(validCycle({ revisedBoard: revisedBoard.slice(1) }));
  assert.equal(result.status, "blocked");
  assert.ok(result.issues.some(issue => issue.code === "incomplete_revised_board"));
});
test("peer coverage requires all five other agents for every role", () => {
  const brokenPlan = debatePlan.map(turn => turn.agentId === "explorateur" ? { ...turn, peerIds: ["architecte"] } : turn);
  const result = evaluateCouncilCycle(validCycle({ debatePlan: brokenPlan }));
  assert.ok(result.issues.some(issue => issue.code === "invalid_peer_coverage"));
});
test("broken revision provenance blocks a cycle", () => {
  const board = makeBlackboard();
  board.entries.find(entry => entry.type === "revision").supersedes = "wrong-event";
  const result = evaluateCouncilCycle(validCycle({ blackboardState: board }));
  assert.ok(result.issues.some(issue => issue.code === "broken_revision_link"));
});
test("broken append-only event chain blocks a cycle", () => {
  const board = makeBlackboard();
  board.entries[8].previousEntryId = "missing";
  const result = evaluateCouncilCycle(validCycle({ blackboardState: board }));
  assert.ok(result.issues.some(issue => issue.code === "broken_event_chain"));
});
test("model cannot self-promote blackboard entries to verified", () => {
  const board = makeBlackboard();
  board.entries[0].verificationStatus = "verified";
  const result = evaluateCouncilCycle(validCycle({ blackboardState: board }));
  assert.ok(result.issues.some(issue => issue.code === "unsafe_verification_promotion"));
});
test("events from other cycles do not contaminate the selected cycle", () => {
  const board = makeBlackboard();
  board.entries.unshift({ id: "older:v1", version: 1, previousEntryId: null,
    cycleId: "older", type: "initial", agentId: "explorateur",
    content: "Ancien cycle", verificationStatus: "unverified" });
  const result = evaluateCouncilCycle(validCycle({ blackboardState: board }));
  assert.equal(result.eventCount, 14);
  assert.equal(result.status, "ready_for_human_review");
});

test("invalid event versions block the cycle and lower the structural score", () => {
  const board = makeBlackboard();
  board.entries[0].version = 0;
  const result = evaluateCouncilCycle(validCycle({ blackboardState: board }));
  assert.equal(result.status, "blocked");
  assert.ok(result.issues.some(issue => issue.code === "invalid_event_version"));
  assert.ok(result.structuralScore < 100);
});

test("missing or duplicate event identifiers block the cycle and lower the structural score", () => {
  const board = makeBlackboard();
  board.entries[0].id = "";
  const result = evaluateCouncilCycle(validCycle({ blackboardState: board }));
  assert.equal(result.status, "blocked");
  assert.ok(result.issues.some(issue => issue.code === "duplicate_or_missing_event_id"));
  assert.ok(result.structuralScore < 100);
});

test("malformed role collection is blocked without throwing", () => {
  const result = evaluateCouncilCycle(validCycle({ roles: null }));
  assert.equal(result.status, "blocked");
  assert.ok(result.issues.some(issue => issue.code === "invalid_roles_input"));
  assert.ok(result.structuralScore < 100);
});

test("malformed board collections are blocked without throwing", () => {
  const result = evaluateCouncilCycle(validCycle({ initialBoard: {}, revisedBoard: null }));
  assert.equal(result.status, "blocked");
  assert.ok(result.issues.some(issue => issue.code === "invalid_initial_board_input"));
  assert.ok(result.issues.some(issue => issue.code === "invalid_revised_board_input"));
});

test("malformed debate plan is blocked without throwing", () => {
  const result = evaluateCouncilCycle(validCycle({ debatePlan: "not-an-array" }));
  assert.equal(result.status, "blocked");
  assert.ok(result.issues.some(issue => issue.code === "invalid_debate_plan_input"));
});
