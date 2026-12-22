const STOP_WORDS = new Set([
  "avec", "dans", "pour", "mais", "quoi", "quel", "quelle", "comment",
  "que", "qui", "les", "des", "une", "un", "mon", "ma", "mes", "sur",
  "est", "sont", "etre", "être", "avoir", "fait", "faire", "aux", "leur",
  "leurs", "son", "sa", "ses", "pas", "plus", "moins", "tout", "tous",
  "the", "and", "for", "with", "from", "this", "that"
]);

export function normalizeText(value) {
  return String(value ?? "")
    .toLocaleLowerCase("fr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function tokenize(value) {
  return [...new Set(normalizeText(value).split(/\s+/).filter(word => word.length > 2 && !STOP_WORDS.has(word)))];
}

export function createMemoryRecord({ title, body, category = "Autre", source = "manual", confidence = "user-confirmed", tags = [] }, now = new Date().toISOString(), id = globalThis.crypto?.randomUUID?.() || `memory-${Date.now()}-${Math.random().toString(36).slice(2)}`) {
  const cleanTitle = String(title ?? "").trim();
  const cleanBody = String(body ?? "").trim();
  if (!cleanTitle || !cleanBody) throw new TypeError("Une mémoire doit avoir un titre et un contenu.");
  return {
    id,
    title: cleanTitle,
    body: cleanBody,
    category: String(category || "Autre").slice(0, 60),
    source: String(source || "manual").slice(0, 60),
    confidence: ["user-confirmed", "imported", "inferred"].includes(confidence) ? confidence : "user-confirmed",
    tags: [...new Set((Array.isArray(tags) ? tags : []).map(tag => String(tag).trim().slice(0, 40)).filter(Boolean))].slice(0, 12),
    date: now,
    updatedAt: now
  };
}

function scoreRecord(queryTokens, queryNormalized, record) {
  const title = normalizeText(record.title);
  const body = normalizeText(record.body);
  const category = normalizeText(record.category);
  const tags = normalizeText(Array.isArray(record.tags) ? record.tags.join(" ") : "");
  let score = 0;
  const matched = [];
  for (const token of queryTokens) {
    let points = 0;
    if (title.split(" ").includes(token)) points += 8;
    else if (title.includes(token)) points += 5;
    if (body.split(" ").includes(token)) points += 3;
    else if (body.includes(token)) points += 1;
    if (category.split(" ").includes(token)) points += 2;
    if (tags.split(" ").includes(token)) points += 4;
    if (points) {
      score += points;
      matched.push(token);
    }
  }
  if (queryNormalized.length >= 5 && title.includes(queryNormalized)) score += 12;
  if (queryNormalized.length >= 5 && body.includes(queryNormalized)) score += 6;
  return { score, matched };
}

export function searchMemory(query, collections = {}, limit = 8) {
  const normalized = normalizeText(query);
  const queryTokens = tokenize(query);
  if (!queryTokens.length || !normalized) return [];
  const all = [
    ...(Array.isArray(collections.memories) ? collections.memories : []).map(item => ({ ...item, kind: "Mémoire" })),
    ...(Array.isArray(collections.notes) ? collections.notes : []).map(item => ({ ...item, kind: "Note" })),
    ...(Array.isArray(collections.projects) ? collections.projects : []).map(item => ({ ...item, kind: "Projet" }))
  ];
  return all
    .map(item => {
      const { score, matched } = scoreRecord(queryTokens, normalized, item);
      return { ...item, score, matched };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || String(b.updatedAt || b.date || "").localeCompare(String(a.updatedAt || a.date || "")))
    .slice(0, Math.max(1, Math.min(20, Number(limit) || 8)));
}

const api = { normalizeText, tokenize, createMemoryRecord, searchMemory };
if (typeof globalThis !== "undefined") globalThis.MARVIN_BRAIN = api;
