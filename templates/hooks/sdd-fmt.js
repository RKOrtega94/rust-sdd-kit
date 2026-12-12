#!/usr/bin/env node
// Stop hook of sdd-implementer: runs `cargo fmt --all` in the agent's working directory (its worktree, if isolated).
// ponytail: always exits 0. Exit 2 would keep the agent running; a formatting failure (syntax error) shows up in its own checks.
const fs = require('fs');
const { spawnSync } = require('child_process');

let cwd = process.cwd();
try {
  cwd = JSON.parse(fs.readFileSync(0, 'utf8')).cwd || cwd;
} catch {}
const r = spawnSync('cargo', ['fmt', '--all'], { cwd, encoding: 'utf8' });
if (r.status !== 0) process.stderr.write(`sdd-fmt: cargo fmt --all failed in ${cwd}: ${r.error || r.stderr}\n`);
process.exit(0);
