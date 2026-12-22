const BLOCKED_PATTERNS = [
  { id: "dynamic-code", pattern: /\\b(?:eval|Function)\\s*\\(/, message: "Exécution dynamique de code détectée." },
  { id: "process-execution", pattern: /\\b(?:child_process|execSync|spawnSync|execFileSync)\\b/, message: "Accès à l'exécution de processus détecté." },
  { id: "filesystem-write", pattern: /\\b(?:writeFileSync|appendFileSync|createWriteStream|rmSync|unlinkSync)\\b/, message: "Écriture ou suppression de fichiers détectée." },
  { id: "credential-access", pattern: /\\b(?:process\\.env|document\\.cookie)\\b/, message: "Accès potentiel à des secrets ou cookies détecté." },
  { id: "secret-literal", pattern: /(?:sk-[A-Za-z0-9_-]{16,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/, message: "Une clé ou un secret semble être présent." }
];

const REVIEW_PATTERNS = [
  { id: "network", pattern: /\\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\\s*\\(/, message: "Communication réseau à examiner." },
  { id: "storage", pattern: /\\b(?:localStorage|sessionStorage|indexedDB)\\b/, message: "Accès au stockage local à examiner." },
  { id: "html-injection", pattern: /\\.innerHTML\\s*=/, message: "Injection HTML potentielle à examiner." }
];

export function reviewCodeDraft(draft) {
  if (!draft || !Array.isArray(draft.files) || draft.files.length < 1) {
    throw new TypeError("Brouillon de code invalide.");
  }
  const findings = [];
  for (const file of draft.files) {
    if (!file || typeof file.path !== "string" || typeof file.content !== "string") {
      throw new TypeError("Fichier de brouillon invalide.");
    }
    for (const rule of BLOCKED_PATTERNS) {
      if (rule.pattern.test(file.content)) {
        findings.push({ id: rule.id, severity: "block", path: file.path, message: rule.message });
      }
    }
    for (const rule of REVIEW_PATTERNS) {
      if (rule.pattern.test(file.content)) {
        findings.push({ id: rule.id, severity: "review", path: file.path, message: rule.message });
      }
    }
  }
  const hasTests = draft.files.some(file => file.path.startsWith("test/") && /\\.(?:js|mjs)$/.test(file.path));
  if (!hasTests) findings.push({ id: "missing-tests", severity: "review", path: "", message: "Aucun fichier de test JavaScript fourni." });
  const blocked = findings.some(item => item.severity === "block");
  return {
    status: blocked ? "blocked" : findings.length ? "review" : "clear",
    findings,
    filesReviewed: draft.files.length,
    hasTests,
    executed: false,
    limitations: [
      "Analyse statique heuristique : des faux positifs et des oublis sont possibles.",
      "Aucun code n'a été exécuté ; ce résultat ne constitue pas une certification de sécurité."
    ]
  };
}

if (typeof globalThis !== "undefined") globalThis.MARVIN_CODE_REVIEW = { reviewCodeDraft };
