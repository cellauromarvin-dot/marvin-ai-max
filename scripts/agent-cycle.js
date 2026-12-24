import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SKIP = new Set(['.git', 'node_modules', '.vercel', 'coverage', 'dist', 'build']);
const SOURCE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.html', '.css', '.json', '.yml', '.yaml', '.md']);
const MAX_FILES = 1200;
const MAX_FINDINGS = 80;

function walk(dir, output = []) {
  if (output.length >= MAX_FILES) return output;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || entry.name.startsWith('.env')) continue;
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(absolute, output);
    else if (SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) output.push(absolute);
    if (output.length >= MAX_FILES) break;
  }
  return output;
}

function readText(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch { return ''; }
}
function relative(file) { return path.relative(ROOT, file).split(path.sep).join('/'); }
function addFinding(list, agent, severity, title, file, line, evidence, recommendation) {
  list.push({ agent, severity, title, file: file ? relative(file) : 'repository', line: line || null,
    evidence: String(evidence || '').slice(0, 180), recommendation });
}

export function runAgentCycle(root = ROOT) {
  const previousRoot = process.cwd();
  process.chdir(root);
  try {
    const files = walk(root);
    const findings = [];

    // Explorateur : détecter les tâches explicitement laissées inachevées.
    for (const file of files) {
      readText(file).split(/\r?\n/).forEach((line, index) => {
        if (/\b(TODO|FIXME|XXX)\b/i.test(line) && findings.length < MAX_FINDINGS)
          addFinding(findings, 'Explorateur', 'low', 'Travail marqué comme incomplet', file, index + 1,
            line.trim(), 'Vérifier si ce point est toujours pertinent et le convertir en tâche testable.');
      });
    }

    // Fiabilité : vérifier les mécanismes de validation déclarés.
    const packageFile = path.join(root, 'package.json');
    const workflowFile = path.join(root, '.github/workflows/check-js.yml');
    const testDir = path.join(root, 'tests');
    const pkg = (() => { try { return JSON.parse(readText(packageFile)); } catch { return {}; } })();
    const testFiles = fs.existsSync(testDir) ? fs.readdirSync(testDir).filter(name => name.endsWith('.test.js')) : [];
    if (!testFiles.length) addFinding(findings, 'Fiabilité', 'medium', 'Aucun fichier de test détecté', null, null,
      'tests/*.test.js absent ou vide', 'Ajouter des tests automatisés pour les fonctions critiques.');
    if (!fs.existsSync(workflowFile)) addFinding(findings, 'Fiabilité', 'high', 'Workflow de validation absent', null, null,
      '.github/workflows/check-js.yml absent', 'Créer une CI qui vérifie la syntaxe et exécute les tests avant fusion.');
    if (!pkg.engines?.node) addFinding(findings, 'Fiabilité', 'low', 'Version Node non déclarée', packageFile, 1,
      'package.json sans engines.node', 'Déclarer la version Node attendue pour rendre les exécutions reproductibles.');

    // Gardien : signaux de code à examiner, sans conclure automatiquement à une faille.
    for (const file of files.filter(item => ['.js', '.html'].includes(path.extname(item).toLowerCase()))) {
      readText(file).split(/\r?\n/).forEach((line, index) => {
        const checks = [
          [/\.innerHTML\s*=/, 'Affectation de innerHTML à examiner', 'Vérifier que la valeur est fiable ou préférer textContent / DOM sûr.'],
          [/\beval\s*\(/, 'Usage de eval à examiner', 'Éviter eval ; préférer un parseur ou une fonction explicite.'],
          [/new\s+Function\s*\(/, 'Construction dynamique de fonction à examiner', 'Vérifier que le code n’est jamais contrôlé par une entrée utilisateur.']
        ];
        for (const [pattern, title, recommendation] of checks)
          if (pattern.test(line) && findings.length < MAX_FINDINGS)
            addFinding(findings, 'Gardien', 'medium', title, file, index + 1, line.trim(), recommendation);
      });
    }

    // Architecte : signaler les fichiers exceptionnellement volumineux.
    for (const file of files) {
      const lineCount = readText(file).split(/\r?\n/).length;
      if (lineCount > 1400) addFinding(findings, 'Architecte', 'low', 'Fichier volumineux à examiner', file, null,
        `${lineCount} lignes`, 'Identifier des modules autonomes sans lancer de refactorisation automatique.');
    }

    // Contradicteur + arbitre : exiger un indice, dédupliquer et classer.
    const rank = { high: 0, medium: 1, low: 2 };
    const unique = new Map();
    for (const item of findings) {
      const key = `${item.title}|${item.file}|${item.line || 0}`;
      const old = unique.get(key);
      if (!old || rank[item.severity] < rank[old.severity]) unique.set(key, item);
    }
    const ordered = [...unique.values()].filter(item => item.evidence).sort((a, b) =>
      rank[a.severity] - rank[b.severity] || a.file.localeCompare(b.file) || (a.line || 0) - (b.line || 0));
    return {
      schemaVersion: 1, generatedAt: new Date().toISOString(), mode: 'local-static-no-model-calls',
      agents: ['Explorateur', 'Fiabilité', 'Gardien', 'Architecte', 'Contradicteur', 'Arbitre'],
      scannedFiles: files.length, findings: ordered.slice(0, MAX_FINDINGS),
      summary: {
        high: ordered.filter(item => item.severity === 'high').length,
        medium: ordered.filter(item => item.severity === 'medium').length,
        low: ordered.filter(item => item.severity === 'low').length,
        requiresHumanReview: true
      },
      limitations: [
        'Les agents sont des contrôles déterministes locaux, pas des modèles de langage indépendants.',
        'Une détection est une piste à vérifier, pas une preuve de vulnérabilité ou de défaut.',
        'Ce cycle ne modifie aucun fichier source, ne fusionne aucune PR et ne déploie rien.'
      ]
    };
  } finally { process.chdir(previousRoot); }
}

export function formatAgentReport(report) {
  const lines = [
    '# MARVIN AI MAX — cycle collaboratif', '',
    `- Date : ${report.generatedAt}`,
    `- Mode : ${report.mode}`,
    `- Fichiers analysés : ${report.scannedFiles}`,
    `- Agents : ${report.agents.join(', ')}`,
    `- Priorités : ${report.summary.high} haute(s), ${report.summary.medium} moyenne(s), ${report.summary.low} basse(s)`,
    '', '## Décisions de l’arbitre', ''
  ];
  if (!report.findings.length)
    lines.push('Aucun signal détecté par les contrôles actuels. Cela ne prouve pas l’absence de défaut.');
  for (const item of report.findings) lines.push(
    `### [${item.severity.toUpperCase()}] ${item.title}`,
    `- Agent : ${item.agent}`,
    `- Emplacement : ${item.file}${item.line ? `:${item.line}` : ''}`,
    `- Indice : ${item.evidence}`,
    `- Action proposée : ${item.recommendation}`, ''
  );
  lines.push('## Limites', '', ...report.limitations.map(item => `- ${item}`), '');
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const report = runAgentCycle();
  const markdown = formatAgentReport(report);
  fs.mkdirSync('agent-reports', { recursive: true });
  fs.writeFileSync('agent-reports/latest.md', markdown);
  fs.writeFileSync('agent-reports/latest.json', JSON.stringify(report, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  console.log(markdown);
}
