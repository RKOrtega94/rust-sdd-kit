#!/usr/bin/env node
// SessionStart hook (project .claude/settings.json): prints branch, uncommitted files and feature status.
// Claude Code adds this stdout to the orchestrator's context. Usage: node sdd-context.js <features dir>
// ponytail: always exits 0; a missing git or features dir just drops that part.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const featuresDir = process.argv[2] || 'docs/features';
const MAX_FILES = 20;
const out = ['SDD state (sdd-context hook, read at session start):'];

const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
try {
  out.push(`Branch: ${git('branch', '--show-current') || '(detached)'}`);
  const changed = git('status', '--short').split('\n').filter(Boolean);
  const more = changed.length > MAX_FILES ? ` (+${changed.length - MAX_FILES} more)` : '';
  out.push(`Uncommitted: ${changed.length ? changed.slice(0, MAX_FILES).join(', ') + more : 'none'}`);
} catch {
  out.push('Git: not available or not a repository');
}

const status = (file) => {
  try {
    const m = fs.readFileSync(file, 'utf8').match(/\*\*Status:\*\*\s*([A-Za-z ]+?)\s*(<!--|$)/m);
    return m ? m[1] : '?';
  } catch {
    return 'missing';
  }
};
const tasks = (file) => {
  try {
    const s = fs.readFileSync(file, 'utf8');
    return `${(s.match(/- \[[xX]\]/g) || []).length}/${(s.match(/- \[[ xX]\]/g) || []).length}`;
  } catch {
    return 'missing';
  }
};
try {
  const dir = path.join(root, featuresDir);
  const features = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory());
  out.push(`Features (${featuresDir}):${features.length ? '' : ' none'}`);
  for (const f of features) {
    const p = (n) => path.join(dir, f.name, n);
    out.push(`- ${f.name}: SPEC ${status(p('SPEC.md'))}, PLAN ${status(p('PLAN.md'))}, TASKS ${tasks(p('TASKS.md'))}`);
  }
} catch {
  out.push(`Features: ${featuresDir} not found`);
}
console.log(out.join('\n'));
