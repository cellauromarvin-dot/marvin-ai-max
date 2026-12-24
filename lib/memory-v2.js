const REQUIRED_COLLECTIONS = ["memories", "notes", "projects", "messages"];
const MAX_COLLECTION_ITEMS = 20000;
const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

export function normalizeMemoryText(value) {
  return String(value ?? "").toLocaleLowerCase("fr").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function words(value) {
  return new Set(normalizeMemoryText(value).split(/\s+/).filter(word => word.length > 2));
}

function similarity(a, b) {
  const left = words(a), right = words(b);
  if (!left.size || !right.size) return 0;
  let common = 0;
  for (const word of left) if (right.has(word)) common++;
  return common / (left.size + right.size - common);
}

export function analyzeMemory(memories = []) {
  const items = Array.isArray(memories) ? memories.filter(item => item && typeof item === "object") : [];
  const duplicates = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      const normalizedTitleA = normalizeMemoryText(a.title);
      const normalizedTitleB = normalizeMemoryText(b.title);
      // Empty or punctuation-only titles carry no identity and must not match each other.
      const sameTitle = Boolean(normalizedTitleA && normalizedTitleB && normalizedTitleA === normalizedTitleB);
      const titleScore = similarity(a.title, b.title);
      const bodyScore = similarity(a.body, b.body);
      if (sameTitle || (titleScore >= 0.65 && bodyScore >= 0.35)) {
        duplicates.push({
          firstId: String(a.id ?? i), secondId: String(b.id ?? j),
          firstTitle: String(a.title ?? "Sans titre"),
          secondTitle: String(b.title ?? "Sans titre"),
          confidence: sameTitle ? "titre identique" : "contenus proches",
          titleSimilarity: Math.round(titleScore * 100),
          bodySimilarity: Math.round(bodyScore * 100)
        });
      }
    }
  }
  const missingMetadata = items.filter(item => !item.source || !item.confidence || !item.category).length;
  return {
    total: items.length,
    duplicatePairs: duplicates.length,
    missingMetadata,
    duplicates: duplicates.slice(0, 100),
    scannedAt: new Date().toISOString(),
    limitations: [
      "Une ressemblance ne prouve pas qu'il s'agit d'un doublon.",
      "Les souvenirs contradictoires ne sont pas automatiquement fusionnés.",
      "L'analyse compare les titres et les textes ; elle ne comprend pas leur sens."
    ]
  };
}

export function createBackupEnvelope(data, exportedAt = new Date().toISOString()) {
  const safeData = data && typeof data === "object" && !Array.isArray(data) ? data : {};
  return {
    app: "MARVIN AI MAX",
    format: "marvin-backup",
    schemaVersion: 2,
    exportedAt,
    counts: Object.fromEntries(REQUIRED_COLLECTIONS.map(key => [key, Array.isArray(safeData[key]) ? safeData[key].length : 0])),
    data: safeData
  };
}

export function validateBackup(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { valid: false, error: "Le fichier ne contient pas une sauvegarde JSON valide." };
  }
  const data = input.data && typeof input.data === "object" && !Array.isArray(input.data) ? input.data : input;
  for (const key of REQUIRED_COLLECTIONS) {
    if (!Array.isArray(data[key])) return { valid: false, error: "Collection absente ou invalide : " + key + "." };
    if (data[key].length > MAX_COLLECTION_ITEMS) return { valid: false, error: "Trop d'éléments dans : " + key + "." };
  }
  if (data.memories.some(item => !item || typeof item !== "object" || typeof item.title !== "string" || typeof item.body !== "string")) {
    return { valid: false, error: "Une mémoire ne possède pas un titre et un contenu valides." };
  }
  return {
    valid: true,
    data,
    schemaVersion: Number(input.schemaVersion) || 1,
    counts: Object.fromEntries(REQUIRED_COLLECTIONS.map(key => [key, data[key].length]))
  };
}

export const MEMORY_BACKUP_MAX_BYTES = MAX_BACKUP_BYTES;
if (typeof globalThis !== "undefined") globalThis.MARVIN_MEMORY_V2 = {
  analyzeMemory, createBackupEnvelope, validateBackup, MEMORY_BACKUP_MAX_BYTES
};
