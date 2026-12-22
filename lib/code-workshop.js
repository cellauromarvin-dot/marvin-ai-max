const MAX_FILES = 6;
const MAX_FILE_CHARS = 30000;
const ROOTS = ["lib/", "test/", "components/", "src/"];

export function validateCodeDraft(draft) {
  if (!draft || typeof draft !== "object" || !Array.isArray(draft.files)) {
    throw new TypeError("Le brouillon ne contient pas de liste de fichiers.");
  }
  if (draft.files.length < 1 || draft.files.length > MAX_FILES) {
    throw new RangeError("Le brouillon doit contenir entre 1 et 6 fichiers.");
  }
  const seen = new Set();
  const files = draft.files.map(file => {
    const path = file?.path;
    const content = file?.content;
    const safe = typeof path === "string" && path.length <= 180 &&
      !path.startsWith("/") && !path.includes("\\") &&
      !path.split("/").some(part => !part || part === "." || part === "..") &&
      /^[a-zA-Z0-9._/-]+$/.test(path) &&
      ROOTS.some(root => path.startsWith(root)) &&
      /\.(js|mjs|css|html|json|md)$/.test(path);
    if (!safe || typeof content !== "string" || content.length > MAX_FILE_CHARS || seen.has(path)) {
      throw new TypeError("Chemin, contenu ou doublon de fichier non autorisé.");
    }
    seen.add(path);
    return { path, content };
  });
  return {
    summary: String(draft.summary || "Brouillon de code").slice(0, 1200),
    files,
    tests: Array.isArray(draft.tests) ? draft.tests.slice(0, 12).map(x => String(x).slice(0, 300)) : [],
    risks: Array.isArray(draft.risks) ? draft.risks.slice(0, 12).map(x => String(x).slice(0, 300)) : [],
    executed: false,
    reviewRequired: true
  };
}

if (typeof globalThis !== "undefined") globalThis.MARVIN_CODE_WORKSHOP = { validateCodeDraft };
