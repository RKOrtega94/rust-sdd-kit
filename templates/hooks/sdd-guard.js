#!/usr/bin/env node
// PreToolUse guard wired in agent frontmatter. No argument: allowlist mode (sdd-qa).
// Argument `reviewer`: same allowlist, and writes only into its memory directory (`memory: project` adds Write/Edit).
// Argument `implementer`: denylist of destructive commands only (sdd-implementer writes code and commits in worktrees).
// Claude Code passes the tool call as JSON on stdin; exit 2 blocks it and stderr goes back to the agent.
// ponytail: prefix allowlist over naively split segments, not a shell parser. Ceiling: separators inside
// quotes split too, so some harmless commands get blocked (never the reverse).
const fs = require('fs');
const path = require('path');

// Command prefixes the agents may run. Add the prefix of a project command that is not cargo (e.g. /^just test\b/).
const ALLOW = [
  /^git (diff|log|status|show|blame|rev-parse|merge-base|ls-files)\b/,
  /^cargo (\+\S+ )?(build|check|clippy|test|nextest|tree|metadata|deny|audit|semver-checks|llvm-cov|mutants|hack|miri)\b/,
  /^cargo fmt\b.*--check\b/,
  /^(cd|ls|pwd|cat|head|tail|grep|rg|wc|sort|uniq|echo)\b/,
];
// Flags and shell constructs that write or hide what runs.
const DENY = [/--fix\b/, /--in-place\b/, /--output\b/, /\$\(/, /`/, /<\(/, />/];
// Commands the implementer must never run: they publish, rewrite history or delete work.
const DESTRUCTIVE = [
  /\bgit\s+push\b/, /\bgit\s+reset\s+--hard\b/, /\bgit\s+clean\b/, /\bgit\s+branch\s+-D\b/,
  /\bgit\s+(checkout|restore)\s+(--\s+)?\.(\s|$)/, /--force\b/,
  /\bcargo\s+(publish|yank|owner|login)\b/, /\brm\s+-\w*(rf|fr)\b/,
];
const REVIEWER_MEMORY = '.claude/agent-memory/sdd-reviewer/';
// Files QA must not write (relative to the project root, forward slashes).
const PROTECTED = /(^|\/)(Cargo\.toml|Cargo\.lock|build\.rs|rust-toolchain(\.toml)?|deny\.toml|clippy\.toml|\.?rustfmt\.toml)$|^(\.github|\.cargo|\.claude)\//;

function block(msg) {
  process.stderr.write(`sdd-guard: ${msg}. Report the need to the orchestrator instead of working around it.\n`);
  process.exit(2);
}

let input;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
} catch {
  block('unreadable hook input'); // fail closed
}
const tool = input.tool_name;
const args = input.tool_input || {};

if (process.argv[2] === 'implementer') {
  const cmd = tool === 'Bash' ? String(args.command || '') : '';
  for (const re of DESTRUCTIVE) if (re.test(cmd)) block(`\`${cmd}\` matches ${re}: destructive, ask the user through the orchestrator`);
} else if (tool === 'Bash') {
  const cmd = String(args.command || '')
    .replace(/\s\d?>&\d/g, ' ') // 2>&1
    .replace(/\s\d?>\s*\/dev\/null/g, ' ') // >/dev/null, 2>/dev/null
    .replace(/\s>\s*target\/(?![^\s]*\.\.)[\w.\/-]+/g, ' '); // > target/x.diff (build dir only)
  for (const re of DENY) if (re.test(cmd)) block(`\`${args.command}\` uses ${re} (writes or hides commands)`);
  for (const raw of cmd.split(/&&|\|\||[;&|\n]/)) {
    const seg = raw.trim().replace(/^(\w+=\S*\s+)+/, ''); // drop leading VAR=value
    if (seg && !ALLOW.some((re) => re.test(seg))) block(`\`${seg}\` is not in this agent's command allowlist`);
  }
} else if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const file = args.file_path || args.notebook_path || '';
  const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join('/');
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) block(`${file} is outside the project`);
  if (process.argv[2] === 'reviewer') {
    if (!rel.startsWith(REVIEWER_MEMORY)) block(`${rel}: the reviewer writes only its memory (${REVIEWER_MEMORY})`);
  } else if (PROTECTED.test(rel)) block(`${rel} is a Cargo, toolchain, lint, CI or agent file`);
}
process.exit(0);
