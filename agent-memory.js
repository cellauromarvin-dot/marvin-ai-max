const STOP_WORDS = new Set([
  "avec","dans","pour","mais","donc","ainsi","plus","moins","être","avoir",
  "faire","cela","ceci","leur","leurs","elle","elles","nous","vous","vous",
  "the","and","for","with","from","that","this","into","then","than"
]);

function tokenize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z0-9]{3,}/g) || [];
}

/**
 * Selects memories by lexical relevance to the current mission.
 * Recency is only a tie-breaker; it never outweighs a topical match.
 * The function is deterministic and does not mutate the supplied records.
 */
export function rankAgentMemories(records, query, options = {}) {
  if (!Array.isArray(records)) return [];

  const limit = Number.isFinite(options.limit)
    ? Math.max(0, Math.floor(options.limit))
    : 18;
  if (!limit) return [];

  const maxPerAgent = Number.isFinite(options.maxPerAgent)
    ? Math.max(1, Math.floor(options.maxPerAgent))
    : 4;
  const agentId = options.agentId == null ? null : String(options.agentId);
  const queryTerms = [...new Set(tokenize(query).filter(term => !STOP_WORDS.has(term)))];

  const ranked = records
    .map((record, index) => {
      if (!record || typeof record !== "object") return null;
      if (record.verification?.status === "human_rejected") return null;
      if (agentId !== null && String(record.agentId || "") !== agentId) return null;
      const knowledge = String(record.knowledge || "");
      if (!knowledge.trim()) return null;

      const memoryTerms = new Set(tokenize([
        record.agentName || "",
        record.title || "",
        knowledge
      ].join(" ")));
      let score = record.verification?.status === "human_verified" ? 2 : 0;
      for (const term of queryTerms) {
        if (memoryTerms.has(term)) score += term.length >= 7 ? 2 : 1;
      }
      return { record, index, score };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aDate = Date.parse(a.record.date || "");
      const bDate = Date.parse(b.record.date || "");
      if (Number.isFinite(aDate) && Number.isFinite(bDate) && aDate !== bDate) {
        return bDate - aDate;
      }
      return b.index - a.index;
    });

  const selected = [];
  const counts = new Map();
  for (const item of ranked) {
    const id = String(item.record.agentId || "");
    if (id) {
      const count = counts.get(id) || 0;
      if (count >= maxPerAgent) continue;
      counts.set(id, count + 1);
    }
    selected.push(item.record);
    if (selected.length >= limit) break;
  }
  return selected;
}
