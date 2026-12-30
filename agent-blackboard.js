const MAX_CONTENT = 6000;
const MAX_SOURCE_REFS = 8;

function boundedText(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function cleanSourceRefs(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_SOURCE_REFS).flatMap(source => {
    const id = boundedText(source?.id, 12);
    const url = boundedText(source?.url, 1000);
    if (!/^S[1-8]$/.test(id) || !/^https?:\/\//i.test(url)) return [];
    return [{ id, title: boundedText(source?.title || "Source sans titre", 180), url }];
  });
}

export function createBlackboardState(value = {}) {
  const entries = Array.isArray(value?.entries) ? value.entries.slice() : [];
  let previousVersion = 0;
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
        !Number.isSafeInteger(entry.version) || entry.version <= previousVersion) {
      throw new Error("Historique du tableau noir invalide : versions absentes, non sûres ou non croissantes.");
    }
    previousVersion = entry.version;
  }
  const suppliedVersion = Number.isSafeInteger(value?.version) && value.version >= 0 ? value.version : 0;
  return { version: Math.max(previousVersion, suppliedVersion), entries };
}

/**
 * Append-only event journal. Every entry receives a monotonically increasing version.
 * The returned state is new; the input state and its entries are never mutated.
 */
export function appendBlackboardEntry(state, input = {}) {
  const current = createBlackboardState(state);
  const cycleId = boundedText(input.cycleId, 100);
  const agentId = boundedText(input.agentId, 80);
  const content = boundedText(input.content, MAX_CONTENT);
  const type = ["initial", "scientific_review", "reliability_review", "revision"].includes(input.type)
    ? input.type : "";
  if (!cycleId || !agentId || !content || !type) {
    throw new Error("Entrée de tableau noir incomplète.");
  }
  // Keep the journal's monotonic version counter within JavaScript's safe integer range.
  if (!Number.isSafeInteger(current.version) || current.version >= Number.MAX_SAFE_INTEGER) {
    throw new Error("Version du tableau noir hors limite.");
  }
  const version = current.version + 1;
  const previous = current.entries[current.entries.length - 1];
  const entry = {
    id: cycleId + ":v" + version,
    version,
    previousEntryId: previous?.id || null,
    cycleId,
    type,
    agentId,
    agentName: boundedText(input.agentName || agentId, 100),
    content,
    sourceRefs: cleanSourceRefs(input.sourceRefs),
    verificationStatus: "unverified",
    supersedes: boundedText(input.supersedes, 120) || null,
    createdAt: boundedText(input.createdAt || new Date().toISOString(), 40)
  };
  return { version, entries: [...current.entries, entry] };
}

function taggedLines(entry, tag) {
  const escaped = tag.replace(/[.*+?^${}|[\]\\]/g, "\\$&");
  const pattern = new RegExp("^\\s*(?:[-*•]\\s*)?" + escaped + "\\s*:\\s*(.+)$", "i");
  return String(entry.content || "").split(/\r?\n/).flatMap((line, index) => {
    const match = line.match(pattern);
    return match ? [{ line: index + 1, text: boundedText(match[1], 1200), sourceIds: [...match[1].matchAll(/\[(S[1-8])\]/g)].map(item => item[1]) }] : [];
  });
}

/**
 * Derive review registers without upgrading model claims to verified facts.
 * "ERREUR RÉFUTÉE" remains a claim until a human validates its evidence.
 */
export function deriveBlackboardRegisters(state) {
  const entries = createBlackboardState(state).entries;
  const claims = [];
  const hypotheses = [];
  const refutationClaims = [];
  const unresolvedDisagreements = [];
  for (const entry of entries) {
    const base = {
      entryId: entry.id,
      version: entry.version,
      cycleId: entry.cycleId,
      agentId: entry.agentId,
      sourceRefs: cleanSourceRefs(entry.sourceRefs),
      verificationStatus: "unverified"
    };
    const citedSources = item => {
      const ids = new Set(item.sourceIds);
      return base.sourceRefs.filter(source => ids.has(source.id));
    };
    for (const item of taggedLines(entry, "AFFIRMATION")) {
      claims.push({ ...base, sourceRefs: citedSources(item), line: item.line, text: item.text });
    }
    for (const item of taggedLines(entry, "HYPOTHÈSE À TESTER")) {
      hypotheses.push({ ...base, sourceRefs: citedSources(item), line: item.line, text: item.text, status: "proposed" });
    }
    for (const item of taggedLines(entry, "ERREUR RÉFUTÉE")) {
      refutationClaims.push({ ...base, sourceRefs: citedSources(item), line: item.line, text: item.text, status: "claimed_not_verified" });
    }
    for (const item of taggedLines(entry, "DÉSACCORD OUVERT")) {
      unresolvedDisagreements.push({ ...base, sourceRefs: citedSources(item), line: item.line, text: item.text, status: "unresolved" });
    }
  }
  return { claims, hypotheses, refutationClaims, unresolvedDisagreements };
}
