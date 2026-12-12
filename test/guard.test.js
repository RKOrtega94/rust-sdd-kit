// Self-check for templates/hooks/sdd-guard.js: node test/guard.test.js
const assert = require('assert');
const path = require('path');
const { spawnSync } = require('child_process');

const guard = path.join(__dirname, '..', 'templates', 'hooks', 'sdd-guard.js');
const root = path.resolve(__dirname, 'fake-project');
const run = (input, role) =>
  spawnSync(process.execPath, role ? [guard, role] : [guard], {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  }).status;
const bash = (command) => run({ tool_name: 'Bash', tool_input: { command } });
const write = (file_path) => run({ tool_name: 'Write', tool_input: { file_path } });
const impl = (command) => run({ tool_name: 'Bash', tool_input: { command } }, 'implementer');

const cases = [
  [bash('git status'), 0],
  [bash('git diff HEAD~1 -- src/lib.rs | head -50'), 0],
  [bash('cargo clippy --all-targets --message-format=short -- -D warnings 2>&1 | tail -20'), 0],
  [bash('RUST_LOG=debug cargo nextest run parser --status-level fail'), 0],
  [bash('cargo +nightly miri test'), 0],
  [bash('cargo fmt --check'), 0],
  [bash('cargo fmt'), 2],
  [bash('git push'), 2],
  [bash('git commit -m x'), 2],
  [bash('cargo clippy --fix'), 2],
  [bash('cargo mutants --in-place'), 2],
  [bash('cargo publish'), 2],
  [bash('cargo test && rm -rf src'), 2],
  [bash('cargo test & rm -rf src'), 2],
  [bash('echo x > src/lib.rs'), 2],
  [bash('cat $(rm -rf src)'), 2],
  [bash('git diff --output=src/lib.rs'), 2],
  [bash('git diff main...HEAD > target/mutants.diff && cargo mutants --in-diff target/mutants.diff'), 0],
  [bash('git diff > target/../src/lib.rs'), 2],
  [write(path.join(root, 'tests', 'api.rs')), 0],
  [write(path.join(root, 'src', 'lib.rs')), 0],
  [write('tests/relative.rs'), 0],
  [write(path.join(root, 'Cargo.toml')), 2],
  [write(path.join(root, 'crates', 'core', 'Cargo.toml')), 2],
  [write(path.join(root, 'build.rs')), 2],
  [write(path.join(root, '.github', 'workflows', 'ci.yml')), 2],
  [write(path.join(root, '..', 'elsewhere.rs')), 2],
  [run({ tool_name: 'Read', tool_input: { file_path: '/etc/passwd' } }), 0],
  [run('not json'), 2],
  // reviewer: allowlist, writes only its memory
  [run({ tool_name: 'Write', tool_input: { file_path: path.join(root, '.claude', 'agent-memory', 'sdd-reviewer', 'MEMORY.md') } }, 'reviewer'), 0],
  [run({ tool_name: 'Edit', tool_input: { file_path: path.join(root, 'src', 'lib.rs') } }, 'reviewer'), 2],
  [run({ tool_name: 'Write', tool_input: { file_path: path.join(root, '.claude', 'agent-memory', 'sdd-reviewer', '..', 'x.md') } }, 'reviewer'), 2],
  [run({ tool_name: 'Bash', tool_input: { command: 'git push' } }, 'reviewer'), 2],
  // implementer: denylist only
  [impl('git commit -m "T1: parser"'), 0],
  [impl('git merge worktree-t2'), 0],
  [impl('cargo test && cargo fmt --all'), 0],
  [impl('echo x > src/lib.rs'), 0],
  [run({ tool_name: 'Write', tool_input: { file_path: path.join(root, 'Cargo.toml') } }, 'implementer'), 0],
  [impl('git push origin main'), 2],
  [impl('git push --force-with-lease'), 2],
  [impl('git reset --hard HEAD~1'), 2],
  [impl('git clean -fdx'), 2],
  [impl('git checkout -- .'), 2],
  [impl('git branch -D feature'), 2],
  [impl('cargo publish'), 2],
  [impl('rm -rf target'), 2],
  [impl('rm -fr src'), 2],
];
cases.forEach(([got, want], i) => assert.strictEqual(got, want, `case ${i}: got ${got}, want ${want}`));
console.log(`sdd-guard: ${cases.length} cases ok`);
