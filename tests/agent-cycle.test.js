import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runAgentCycle, formatAgentReport } from '../scripts/agent-cycle.js';

test('le cycle collaboratif produit un rapport traçable sans modifier les sources', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'marvin-cycle-'));
  try {
    fs.mkdirSync(path.join(root, '.github/workflows'), { recursive: true });
    fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ engines: { node: '>=20' } }));
    fs.writeFileSync(path.join(root, '.github/workflows/check-js.yml'), 'name: test\n');
    fs.writeFileSync(path.join(root, 'tests/sample.test.js'), 'test');
    fs.writeFileSync(path.join(root, 'app.js'), '// TODO: add input validation\nconst safe = true;\n');
    const before = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
    const report = runAgentCycle(root);
    assert.equal(report.mode, 'local-static-no-model-calls');
    assert.ok(report.agents.includes('Contradicteur'));
    assert.ok(report.findings.some(item => item.title.includes('incomplet')));
    assert.match(formatAgentReport(report), /Décisions de l’arbitre/);
    assert.equal(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), before);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('le cycle signale les contrôles de fiabilité manquants', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'marvin-cycle-empty-'));
  try {
    const report = runAgentCycle(root);
    assert.ok(report.findings.some(item => item.title.includes('Workflow')));
    assert.ok(report.findings.some(item => item.title.includes('test')));
    assert.equal(report.summary.requiresHumanReview, true);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
