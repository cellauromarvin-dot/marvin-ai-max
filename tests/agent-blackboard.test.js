import test from "node:test";
import assert from "node:assert/strict";
import {
  appendBlackboardEntry,
  createBlackboardState,
  deriveBlackboardRegisters
} from "../agent-blackboard.js";

test("blackboard appends immutable entries with monotonically increasing versions", () => {
  const empty = createBlackboardState();
  const first = appendBlackboardEntry(empty, {
    cycleId: "cycle-1", type: "initial", agentId: "explorateur",
    content: "AFFIRMATION: Le flux est local."
  });
  const second = appendBlackboardEntry(first, {
    cycleId: "cycle-1", type: "revision", agentId: "explorateur",
    content: "AFFIRMATION: Le flux reste local.", supersedes: "cycle-1:v1"
  });
  assert.equal(empty.entries.length, 0);
  assert.equal(first.version, 1);
  assert.equal(second.version, 2);
  assert.equal(second.entries[1].previousEntryId, "cycle-1:v1");
  assert.equal(second.entries[1].supersedes, "cycle-1:v1");
  assert.equal(second.entries[0].content, "AFFIRMATION: Le flux est local.");
});

test("rejects incomplete entries and unknown event types", () => {
  assert.throws(() => appendBlackboardEntry({}, { type: "initial", agentId: "a", content: "x" }));
  assert.throws(() => appendBlackboardEntry({}, {
    cycleId: "c", type: "auto-approve", agentId: "a", content: "x"
  }));
});

test("keeps claims, hypotheses, refutation claims and disagreements separate", () => {
  let state = createBlackboardState();
  state = appendBlackboardEntry(state, {
    cycleId: "cycle-2", type: "revision", agentId: "contradicteur",
    content: [
      "AFFIRMATION: Le test ne couvre pas le cas vide.",
      "HYPOTHÈSE À TESTER: Le navigateur restaure la session après rechargement.",
      "ERREUR RÉFUTÉE: Le cache ne contient jamais le module.",
      "DÉSACCORD OUVERT: Le coût mémoire sur iPhone n'est pas mesuré."
    ].join("\n")
  });
  const registers = deriveBlackboardRegisters(state);
  assert.equal(registers.claims.length, 1);
  assert.equal(registers.hypotheses[0].status, "proposed");
  assert.equal(registers.refutationClaims[0].status, "claimed_not_verified");
  assert.equal(registers.unresolvedDisagreements[0].status, "unresolved");
  assert.ok([registers.claims[0], registers.hypotheses[0], registers.refutationClaims[0]].every(x => x.verificationStatus === "unverified"));
});

test("source provenance only retains supplied safe HTTP references", () => {
  const state = appendBlackboardEntry({}, {
    cycleId: "cycle-3", type: "initial", agentId: "scientifique",
    content: "AFFIRMATION: Source déclarée.",
    sourceRefs: [
      { id: "S1", title: "Doc", url: "https://example.org/doc" },
      { id: "S2", title: "Bad", url: "javascript:alert(1)" },
      { id: "S9", title: "Unknown", url: "https://example.org/other" }
    ]
  });
  assert.deepEqual(state.entries[0].sourceRefs, [
    { id: "S1", title: "Doc", url: "https://example.org/doc" }
  ]);
  assert.equal(deriveBlackboardRegisters(state).claims[0].verificationStatus, "unverified");
});

test("restores a version counter even when the last retained entry is older", () => {
  const restored = createBlackboardState({
    version: 18,
    entries: [{ id: "old:v7", version: 7 }]
  });
  const next = appendBlackboardEntry(restored, {
    cycleId: "new", type: "initial", agentId: "architecte", content: "Test."
  });
  assert.equal(next.version, 19);
  assert.equal(next.entries[1].id, "new:v19");
});

test("provenance is attached to each assertion only when that line cites the source", () => {
  const state = appendBlackboardEntry({}, {
    cycleId: "cycle-4",
    type: "initial",
    agentId: "scientifique",
    content: "AFFIRMATION: Le fait A [S1].\nAFFIRMATION: Le fait B [S2].\nAFFIRMATION: Le fait C sans citation.",
    sourceRefs: [
      { id: "S1", title: "Source A", url: "https://example.org/a" },
      { id: "S2", title: "Source B", url: "https://example.org/b" }
    ]
  });
  const claims = deriveBlackboardRegisters(state).claims;
  assert.deepEqual(claims.map(claim => claim.sourceRefs.map(source => source.id)), [["S1"], ["S2"], []]);
});

test("refuses to append when the version counter would exceed the safe integer range", () => {
  const restored = createBlackboardState({ version: Number.MAX_SAFE_INTEGER, entries: [] });
  assert.throws(() => appendBlackboardEntry(restored, {
    cycleId: "overflow", type: "initial", agentId: "gardien", content: "Ne pas perdre l'ordre."
  }), /Version du tableau noir hors limite/);
  assert.equal(restored.version, Number.MAX_SAFE_INTEGER);
  assert.equal(restored.entries.length, 0);
});

test("refuses to append when a retained entry already has the maximum safe version", () => {
  const original = {
    version: 1,
    entries: [{ id: "older:vmax", version: Number.MAX_SAFE_INTEGER }]
  };
  assert.throws(() => appendBlackboardEntry(original, {
    cycleId: "overflow-from-entry", type: "initial", agentId: "gardien",
    content: "Le compteur dérivé ne doit pas dépasser la précision sûre."
  }), /Version du tableau noir hors limite/);
  assert.equal(original.version, 1);
  assert.equal(original.entries.length, 1);
  assert.equal(original.entries[0].version, Number.MAX_SAFE_INTEGER);
});


test("rejects restored entries with missing, unsafe, duplicate or decreasing versions", () => {
  const malformedStates = [
    { version: 0, entries: [{ id: "missing", cycleId: "c" }] },
    { version: 0, entries: [{ id: "unsafe", version: Number.MAX_SAFE_INTEGER + 1 }] },
    { version: 9, entries: [{ id: "duplicate-a", version: 4 }, { id: "duplicate-b", version: 4 }] },
    { version: 9, entries: [{ id: "decreasing-a", version: 5 }, { id: "decreasing-b", version: 3 }] }
  ];
  for (const original of malformedStates) {
    const snapshot = structuredClone(original);
    assert.throws(
      () => appendBlackboardEntry(original, {
        cycleId: "invalid-restore", type: "initial", agentId: "gardien", content: "Refuser l'historique ambigu."
      }),
      /Historique du tableau noir invalide/
    );
    assert.deepEqual(original, snapshot);
  }
});
