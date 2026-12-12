# rust-sdd-kit

A reusable multi-agent setup for [Claude Code](https://claude.com/claude-code) that enforces Spec-Driven Development in Rust projects: `SPEC -> PLAN -> TASKS -> implement -> validate`. Five role-separated agents (QA on demand), doc templates, a Rust QA playbook and configurable style hooks, installable into any project. Sibling of [spring-sdd-kit](https://github.com/RKOrtega94/spring-sdd-kit).

## Roles

| Agent | Role | Writes files |
|---|---|---|
| `sdd-orchestrator` | Runs as the main session. Thinks, decides, delegates, owns architecture. | No |
| `sdd-implementer` | Writes specs, code, tests, docs; runs cargo checks. | Yes |
| `sdd-explorer` | Reads and reports with `path:line`. | No (tools: Read, Grep, Glob) |
| `sdd-reviewer` | Stage 1: spec compliance (each RF/CA has code and a proving test). Stage 2: quality, security, async and Rust-specific checks. Verdict Approve / Warning / Block. | No (Bash limited by the `sdd-guard` hook) |
| `sdd-qa` | On demand. Scopes from the diff, writes tests for the changed behavior and its blast radius, runs them plus regression, measures coverage (`cargo llvm-cov`) and mutants (`cargo mutants`) when installed. Verdict Pass / Fail with reproductions. | Only `tests/` and `#[cfg(test)]`; the `sdd-guard` hook blocks Cargo, toolchain, lint and CI files |

You choose the model of each agent at install time (or `inherit`).

## Flow

1. Discovery (explorer) -> 2. SPEC + PLAN (implementer writes, orchestrator reviews) -> **Gate A**: you approve SPEC and PLAN -> **Gate B**: you separately authorize implementation -> 3. Implement (implementer) -> 4. Review (reviewer; findings go back to the implementer) -> 5. Completion report.

Approving documents is never authorization to implement. Only one cargo run happens at a time (agents share `target/`). Opt-in: parallel implementers in git worktrees, each with its own `target/`, returning commits you authorize; a non-isolated implementer merges them. The implementer's Stop hook runs `cargo fmt --all` when it finishes.

## Install

In the target project run:

```
npx github:RKOrtega94/rust-sdd-kit
```

It copies the kit to `.rust-sdd-kit/`. Then tell Claude Code:

> follow .rust-sdd-kit/INSTALL.md

(Without Node: clone this repo and tell Claude Code to follow INSTALL.md.)

The agent interviews you and renders everything to your preferences:

| You choose | Options |
|---|---|
| Model per agent | any alias your harness offers, or `inherit` |
| Cargo commands | build check (`clippy` or `check`, short message format), targeted and full test commands (`cargo nextest` when installed, plus doctests), with optional `-j N` / `--test-threads=N` caps for small machines. The install detects `rust-toolchain`, MSRV (`rust-version`) and lint config; with an MSRV the reviewer can run `cargo +<msrv> check` |
| Skills | `rust-qa` (always) plus community Rust skills (best practices, async, testing) and domain ones (pgvector, LLM evaluation) |
| Style hooks | caveman and ponytail level (`off`/`lite`/`full`/`ultra`) and which agents receive each |
| Secret files | `permissions.deny` rules for `.env`, keys and `secrets/`, edited with you |
| Reviewer memory | on (`memory: project`, notes in `.claude/agent-memory/sdd-reviewer/`) or off |
| Instructions file | `CLAUDE.md` only, or tool-agnostic rules in `AGENTS.md` (imported by `CLAUDE.md`) for other coding agents too |
| Parallel implementation | off (sequential) or git worktrees (`worktree.baseRef: "head"` in `.claude/settings.json`, `.claude/worktrees/` git-ignored) |
| Plugins / MCP | ponytail, caveman, rust-analyzer-lsp, engram, graphify, context7 |

Nothing is written to `.claude/settings.json` or `CLAUDE.md` without your consent.

## Hooks

| Hook | Where | Does |
|---|---|---|
| `sdd-guard.js` | reviewer, QA (`PreToolUse`) | allowlist: read-only git, cargo checks/tests/analysis; QA cannot write Cargo, toolchain, lint or CI files; the reviewer writes only its memory folder |
| `sdd-guard.js implementer` | implementer (`PreToolUse`) | denylist: push, hard reset, clean, force, publish, `rm -rf` |
| `sdd-fmt.js` | implementer (`Stop`) | `cargo fmt --all` in the agent's directory when it finishes |
| `sdd-context.js` | project settings (`SessionStart`) | branch, uncommitted files, SPEC/PLAN status and task progress per feature, also after compaction |

All are Node scripts; without Node they do not run (the guard then allows everything).

## Style hooks

[caveman](https://github.com/JuliusBrussee/caveman) and [ponytail](https://github.com/DietrichGebert/ponytail) already inject their rules into subagents through their own `SubagentStart` hooks. The kit only configures them, in the project's `.claude/settings.json`:

```json
"env": {
  "CAVEMAN_DEFAULT_MODE": "ultra",
  "CAVEMAN_SUBAGENT_MATCHER": "^sdd-",
  "PONYTAIL_DEFAULT_MODE": "ultra",
  "PONYTAIL_SUBAGENT_MATCHER": "^sdd-(implementer|reviewer|qa)$"
}
```

Agents keep one precedence rule: style shapes reports and code size; specs stay in full sentences and no acceptance criterion or its test is dropped.

## Requirements

Rust toolchain (`cargo`), git, Node 16.7+ (runs the reviewer and QA `sdd-guard` hook; also `npx`), Claude Code with subagent support (`.claude/agents/`) and Python 3 with PyYAML (or any YAML parser) for the install validation step. Optional: `cargo-nextest`, `cargo-deny` (or `cargo-audit`), `cargo-llvm-cov`, `cargo-mutants`.

## Limits

- The implementer's `Bash` is limited only by a denylist (`sdd-guard implementer`: `git push`, `git reset --hard`, `git clean`, `--force`, `cargo publish`, `rm -rf` and similar). The reviewer and QA run a `PreToolUse` hook (`.claude/hooks/sdd-guard.js`) that allows only read-only git, cargo build/lint/test/analysis commands and text filters, and blocks `--fix`, `--in-place`, output redirection and command substitution. For QA it also blocks writes to `Cargo.toml`, `Cargo.lock`, `build.rs`, toolchain and lint configs, `.github/`, `.cargo/`, `.claude/` and paths outside the project. Still instruction-only: QA editing production code inside `src/` (a `#[cfg(test)]` block cannot be told apart by path) and side effects of the tests the agents run. The hook fails open if Node is missing.
- The explorer is read-only because its tool list has no write or shell tool. Its `permissionMode: plan` is a second layer only: Claude Code ignores a subagent's `permissionMode` when the main session runs in `bypassPermissions`, `acceptEdits` or `auto`.
- Shipped as files copied into the project, not as a Claude Code plugin: plugin subagents cannot use `hooks` or `permissionMode`.
- Subagents cannot spawn subagents; only the main-session orchestrator delegates.
- Model aliases depend on your harness.
- No compact-output CLI (spring-sdd-kit has `sdd`); the proposed commands use `--message-format=short` and quiet test output instead.

## Layout

`templates/agents/` agent files, `templates/hooks/` (`sdd-guard.js`, self-check `npm test`; `sdd-fmt.js`; `sdd-context.js`), `templates/CLAUDE.section.md`, `templates/AGENTS.section.md`, `templates/docs/` (SDD, SPEC, PLAN, generic rules), `templates/skills/rust-qa/`. Placeholders use `{{NAME}}`; see INSTALL.md.

## License

MIT. See LICENSE and NOTICE.
