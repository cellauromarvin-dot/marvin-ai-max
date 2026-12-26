import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("local council wires six isolated roles into a two-round peer debate", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const start = html.indexOf("async function runLocalModelAgentCouncil(){");
  const end = html.indexOf("\nfunction rememberAgentDebate", start);
  assert.ok(start >= 0 && end > start, "local model council is present");
  const council = html.slice(start, end);
  for (const id of ["explorateur", "architecte", "scientifique", "ingenieur", "contradicteur", "fiabilite"]) {
    assert.ok(council.includes('id:"' + id + '"'), "missing agent " + id);
  }
  assert.match(council, /buildRoundRobinPlan\(roles\)/);
  assert.match(council, /for\(const turn of debatePlan\)/);
  assert.match(council, /peerBoard\.length!==5/);
  assert.match(council, /buildDebateMessages/);
  assert.match(council, /scientificReview:peerReview,reliabilityReview:safetyReview/);
  assert.match(council, /status="révisé après débat"/);
  assert.match(council, /data\.agentKnowledge\.slice\(-120\)/);
  assert.match(council, /rounds:14,modelDriven:true/);
});

test("revised contributions, not first drafts, feed the next shared-memory cycle", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const start = html.indexOf("async function runLocalModelAgentCouncil(){");
  const end = html.indexOf("\nfunction rememberAgentDebate", start);
  const council = html.slice(start, end);
  assert.match(council, /const finalBoard=\[\.\.\.revisedBoard,\.\.\.reviewRecords\]/);
  assert.match(council, /for\(const item of finalBoard\)/);
  assert.match(council, /const sharedSummary=finalBoard\.map/);
  assert.match(council, /slice\(0,1800\)/);
});


test("local council appends versioned blackboard entries and keeps disagreements unresolved", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const start = html.indexOf("async function runLocalModelAgentCouncil(){");
  const end = html.indexOf("\nfunction rememberAgentDebate", start);
  const council = html.slice(start, end);
  assert.ok(council.includes('import("./agent-blackboard.js")'));
  assert.ok(council.includes('type:"initial"'));
  assert.ok(council.includes('type:"revision"'));
  assert.ok(council.includes('supersedes:initialBlackboardIds.get'));
  assert.ok(council.includes('data.agentBlackboard=blackboard'));
  assert.ok(council.includes('deriveBlackboardRegisters'));
  assert.ok(council.includes('refutations alléguées non vérifiées'));
});

test("agent tab exposes the persisted blackboard and its separate registers", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes('id="agentBlackboardList"'));
  assert.ok(html.includes("async function renderAgentBlackboard()"));
  assert.ok(html.includes("renderAgentBlackboard();"));
  assert.ok(html.includes("Désaccords non résolus"));
  assert.ok(html.includes("Réfutations alléguées"));
});
