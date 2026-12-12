# INSTALL (instructions for the agent performing the install)

You are installing the SDD orchestrator setup into a TARGET Rust project. Do not skip the questions: never pick models, commands or modes silently. Use the user's language for the conversation. Do every write during the install session: after the restart the main session runs as `sdd-orchestrator`, which cannot write files or run commands.

## 1. Target
- Confirm the target project root with the user (default: current working directory). Do not install into this repo. If this kit sits at `<target>/.rust-sdd-kit/` (copied by `npx`), the target is its parent folder.
- Check `.claude/agents/sdd-*.md` in the target. If any exist, list them and ask before overwriting each.
- The reviewer and QA read changes with `git diff`. If the target is not a git repository, tell the user and offer `git init` (never commit for them).

## 2. Models (ask the user)
Ask which model each agent uses. Offer the aliases available in their harness plus `inherit`. Recommend: orchestrator and reviewer = strongest model; implementer and QA = mid-tier; explorer = fastest/cheapest. If there is no user to ask (non-interactive run), stop and report; never choose defaults. Record the five answers as `{{ORCHESTRATOR_MODEL}}`, `{{IMPLEMENTER_MODEL}}`, `{{REVIEWER_MODEL}}`, `{{EXPLORER_MODEL}}`, `{{QA_MODEL}}`.

## 3. Project settings (ask the user)
- Check `rustc --version` and `cargo --version`; report if missing.
- Detect and report the project's Rust setup (read only; the kit never changes these files): `rust-toolchain.toml` or `rust-toolchain` (pinned channel; cargo picks it up, so the commands carry no `+toolchain`); the MSRV, `rust-version` under `[package]` or `[workspace.package]` in the root and member `Cargo.toml` files (in a workspace take the lowest); lint configuration in `[lints]`, `[workspace.lints]` and `clippy.toml`. If lints are configured and the user picks `cargo check` as build command, warn that only `cargo clippy` applies clippy lints.
- `{{MSRV_CHECK}}`: if an MSRV is set, look for it in `rustup toolchain list`. If it is installed, replace the placeholder with the whole line `- MSRV <version>: when the change touches code or dependencies, run \`cargo +<version> check --all-targets\` (serialized like any cargo run); a failure is HIGH.` If it is not, offer `rustup toolchain install <version> --profile minimal` (explicit yes). With no MSRV, or if the user declines, remove the placeholder line including its line break.
- `{{BUILD_COMMAND}}`: quick build/lint check. Propose `cargo clippy --all-targets --message-format=short -- -D warnings` (or `cargo check --all-targets --message-format=short` for speed). The short format prints one line per diagnostic, which saves agent context.
- `{{TEST_COMMAND}}`: targeted test run. Check `cargo nextest --version`. If it works, propose `cargo nextest run <filter> --status-level fail`; else `cargo test -q <filter>` (`-p <crate>` in workspaces). If nextest is missing, offer `cargo install --locked cargo-nextest` (explicit yes).
- `{{FULL_TEST_COMMAND}}`: full suite. With nextest propose `cargo nextest run --workspace --status-level fail && cargo test --doc --workspace -q` (nextest does not run doctests); else `cargo test --workspace -q`.
- Resource limits (ask): on constrained machines add `-j <N>` to each cargo command (build jobs) and `--test-threads=<N>` to the test commands (after `--` for `cargo test`, directly for `cargo nextest run`). Use the same `--features`/`--profile` in all three commands: different flags across agents invalidate the shared `target/` and force rebuilds. Record them inside the three commands above; the agents run them verbatim.
- Dependency check: the reviewer runs `cargo deny` (or `cargo audit`) when `Cargo.toml`/`Cargo.lock` change. If neither `cargo deny --version` nor `cargo audit --version` works, offer `cargo install --locked cargo-deny` (explicit yes); without it the reviewer reports the check as not run.
- If any of the three commands does not start with `cargo` (e.g. `just test`), note its prefix: step 6 adds it to the guard allowlist.
- Parallel implementation (ask): off (implementers run one at a time) or git worktrees. Explain the cost: each worktree has its own `target/` and starts with a full build, and work comes back as commits on worktree branches that a later implementer merges, so the user must authorize those commits. Worktrees branch from the last commit only with `worktree.baseRef: "head"` (the default branches from the remote default branch). If chosen, step 6 merges `"worktree": { "baseRef": "head" }` into `.claude/settings.json` and adds `.claude/worktrees/` to `.gitignore`.
- `{{FEATURES_DIR}}`: default `docs/features`.
- `{{REVIEWER_MEMORY}}` (ask, recommended on): persistent reviewer memory in `.claude/agent-memory/sdd-reviewer/` (conventions, rejected false positives, recurring defects), loaded at the start of each review. On: replace with the line `memory: project`; off: remove the placeholder line including its line break. It needs Claude Code auto memory on. Ask whether to commit that folder (shared with the team, recommended) or add it to `.gitignore`.
- Instructions file (ask): `CLAUDE.md` only (default), or shared `AGENTS.md`: tool-agnostic SDD and Rust rules in `AGENTS.md` for every coding agent, Claude-specific orchestration in `CLAUDE.md`. Recommend `AGENTS.md` if it already exists or the team also uses other agents (Codex, Cursor, Copilot).
- Secret files (ask): propose these `permissions.deny` rules and let the user add or drop entries: `Read(.env)`, `Read(.env.*)`, `Read(*.pem)`, `Read(*.key)`, `Read(secrets/**)` and the same five with `Edit(...)`. Bare names match at any depth. `.env.*` also hides `.env.example`; drop it if agents need that file. Tell the user these rules cover Claude's file tools and simple shell reads such as `cat .env`, not a script or `grep -r` that opens files itself.
- `{{KNOWN_FAILURES_DOC}}`: optional path to a known-failures doc. If a path is given, replace the placeholder with the whole line `- Known environment failures: see <path>; do not re-diagnose them.`; if not, remove the placeholder line including its line break.
- `{{EXTRA_TOOLS_ORCHESTRATOR}}`, `{{EXTRA_TOOLS_IMPLEMENTER}}`, `{{EXTRA_TOOLS_EXPLORER}}`, `{{EXTRA_TOOLS_REVIEWER}}`, `{{EXTRA_TOOLS_QA}}`: optional extra tool names (e.g. MCP tools) per agent. Non-empty value renders as `, tool1, tool2` (leading comma+space); empty renders as nothing. Suggest, and add only what the user accepts: `AskUserQuestion` and the memory tools (e.g. `mcp__plugin_engram_engram__mem_search, mcp__plugin_engram_engram__mem_save`) for the orchestrator; docs tools (e.g. `mcp__context7__resolve-library-id, mcp__context7__query-docs`) for the implementer and reviewer, if those MCP servers exist in the user's setup.

## 4. Skills (ask the user)
`templates/skills/rust-qa/` always installs (QA playbook). Offer the community skills below, one line each, and install only what the user picks, at project scope: `npx skills add <package> -a claude-code --copy -y` (`--copy` avoids symlink failures on Windows; never `-g` unless the user asks for user scope). Read each installed `SKILL.md` before wiring it in and report anything that is off-stack or asks for credentials or network access.

| Skill | Use | Package |
|---|---|---|
| rust-best-practices | idiomatic Rust (ownership, errors, perf) | `apollographql/skills@rust-best-practices` |
| rust-async-patterns | Tokio, async traits, concurrency | `wshobson/agents@rust-async-patterns` |
| rust-testing | unit/integration/async/property tests | `affaan-m/ecc@rust-testing` |
| pgvector-semantic-search | only if the project uses PostgreSQL + pgvector | `timescale/pg-aiguide@pgvector-semantic-search` |
| llm-evaluation | only for LLM/agent projects (judges, rubrics) | `wshobson/agents@llm-evaluation` |

Then set the preload lines (keep it to one or two skills; the rest load on demand by description):
- `{{SKILLS}}` (implementer and reviewer): `skills: [<names>]` from the installed ones, e.g. `skills: [rust-best-practices]`; if none, remove the placeholder line including its line break.
- `{{QA_SKILLS}}`: `skills: [rust-qa, rust-testing]` if rust-testing is installed, else `skills: [rust-qa]`.
Skill names must match the installed folder names under `.claude/skills/`.

## 5. Style hooks: caveman and ponytail (ask the user)
Both plugins ship their own `SessionStart` and `SubagentStart` hooks that inject their ruleset into the main session and into subagents. Do not write extra hooks; configure them through `env` in the target's `.claude/settings.json`.
- Ask the level for each: caveman (terse output) `off | lite | full | ultra`; ponytail (simplest code) `off | lite | full | ultra`. Ask which agents receive each one. Suggested: caveman on all `sdd-*` subagents; ponytail on implementer, reviewer and QA only (the explorer writes no code, so the ruleset is wasted tokens there).
- If a chosen plugin is not installed, install it first (step 7 commands), with an explicit yes.
- Merge into `.claude/settings.json` (keep all other keys), only with the user's consent:
  ```json
  "env": {
    "CAVEMAN_DEFAULT_MODE": "<level>",
    "CAVEMAN_SUBAGENT_MATCHER": "^sdd-",
    "PONYTAIL_DEFAULT_MODE": "<level>",
    "PONYTAIL_SUBAGENT_MATCHER": "^sdd-(implementer|reviewer|qa)$"
  },
  "enabledPlugins": { "caveman@caveman": true, "ponytail@ponytail": true }
  ```
  Omit the keys of a plugin the user set to `off` or did not pick. The matcher is an unanchored, case-insensitive regex over the subagent type.
- The agent files already state the precedence: style rules shape reports and code size; specs stay in full sentences and no RF/CA or its test is dropped.

## 6. Render and install
Rendering is plain text substitution of the placeholders listed in this file. Any other `{{...}}` found in a template is an error: stop and report it.

1. Create `<target>/.claude/agents/` if needed. Replace every `{{...}}` in `templates/agents/sdd-*.md` and write them there.
2. `.claude/settings.json`: only with the user's consent, merge `"agent": "sdd-orchestrator"`, the `permissions.deny` rules of step 3 (append, skip duplicates), a `SessionStart` hook entry appended to `hooks.SessionStart` (keep existing entries): `{ "hooks": [ { "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/sdd-context.js\" <FEATURES_DIR>" } ] }` with the step 3 features dir (no matcher: it runs at startup, resume, clear and after compaction) (plus the step 5 keys and, if chosen in step 3, `"worktree": { "baseRef": "head" }`; then also append `.claude/worktrees/` to `.gitignore` if missing). Read the existing file, keep all other keys, write back valid JSON, keeping key order and indentation where possible. If an `agent` key already exists with another value, show it and ask before replacing. Create the file if absent.
3. Instruction files. Claude Code reads `AGENTS.md` only when no `CLAUDE.md` exists, so creating a `CLAUDE.md` silently hides an existing `AGENTS.md`; the `@AGENTS.md` import below prevents that.
   - If the user chose `AGENTS.md`: render `templates/AGENTS.section.md` and append it to `AGENTS.md` after one blank line (create it if absent; if a "Spec-Driven Development" section exists, ask whether to replace it).
   - If `AGENTS.md` exists (or was just written) and `CLAUDE.md` does not import it, put the line `@AGENTS.md` at the top of `CLAUDE.md`, followed by a blank line.
   - Then `CLAUDE.md`: render `templates/CLAUDE.section.md` and append it after one blank line (create the file if absent), preserving the file's existing line endings and not rewriting the rest of the file. If a "Multi-agent SDD orchestration" section exists, ask whether to replace it; if the user declines, leave it and report.
4. Copy `templates/hooks/sdd-guard.js`, `sdd-fmt.js` and `sdd-context.js` to `<target>/.claude/hooks/` (show the diff and ask for each that exists and differs). Add any non-cargo command prefix from step 3 to its `ALLOW` list. Check `node --version`; if Node is missing, tell the user the reviewer/QA guard will fail open (commands allowed) and the implementer's denylist, its `cargo fmt` Stop hook and the session context hook will not run until Node is installed.
5. Copy `templates/skills/rust-qa/` unchanged to `<target>/.claude/skills/rust-qa/`. If it already exists, show the diff and ask before overwriting.
6. Copy `templates/docs/*` (rendered; `{{FEATURES_DIR}}` is rendered in these docs too) to `<target>/docs/`. Never overwrite existing files; skip and report them. Create `{{FEATURES_DIR}}` if missing.

## 7. Optional plugins and MCP servers (ask the user)
Offer these, one line each on what they do, and install only the ones the user picks. Recommend at most one memory tool and one code-graph tool: two of a kind duplicate hooks and context on every session. They install software on the machine, so run each command only after an explicit yes; if one fails, report it and continue. Ask the scope for Claude Code plugins: `project` (recorded in `.claude/settings.json`, teammates get prompted) or `user` (only this user).

| Tool | Purpose | Install |
|---|---|---|
| ponytail | simplest working code, less to review | `claude plugin marketplace add DietrichGebert/ponytail --scope <scope>` then `claude plugin install ponytail@ponytail --scope <scope>` |
| caveman | terse output, fewer tokens | `claude plugin marketplace add JuliusBrussee/caveman --scope <scope>` then `claude plugin install caveman@caveman --scope <scope>` |
| rust-analyzer-lsp | go-to-definition, references, diagnostics for agents (needs `rust-analyzer` on PATH: `rustup component add rust-analyzer`) | `claude plugin install rust-analyzer-lsp@claude-plugins-official --scope <scope>` |
| engram (memory, recommended) | decisions and discoveries across sessions; one Go binary with SQLite | binary from https://github.com/Gentleman-Programming/engram/releases or `brew install gentleman-programming/tap/engram`, then `engram setup claude-code` |
| graphify (code graph) | queryable graph of code and docs | `uv tool install graphifyy` (or `pipx install graphifyy`), then `graphify install --project`, then `/graphify .` in Claude Code |
| context7 (docs MCP) | current crate/library docs, so agents do not code from memory | `claude mcp add --scope <scope> context7 -- npx -y @upstash/context7-mcp` |

Alternatives to mention only if asked: claude-mem (memory), codebase-memory-mcp (code graph). Restart the session after installing plugins.

## 8. Validate
- The frontmatter is the text between the first two lines that are exactly `---`. Parse it for each rendered agent with a real YAML parser, e.g. `python -c "import sys,yaml; L=open(sys.argv[1],encoding='utf-8').read().splitlines(); i=[n for n,l in enumerate(L) if l=='---']; d=yaml.safe_load(chr(10).join(L[i[0]+1:i[1]])); assert all(d.get(k) for k in ('name','description','model','tools')),d" FILE`. All five must parse and have non-empty `name`, `description`, `model`, `tools`. If no YAML parser is available, say so in the report instead of claiming it passed.
- Every name in a `skills:` line exists as `.claude/skills/<name>/SKILL.md`.
- `.claude/settings.json` parses as JSON.
- If `AGENTS.md` exists, `CLAUDE.md` contains the line `@AGENTS.md`. With reviewer memory on, `sdd-reviewer.md` has `memory: project`, and the guard with the `reviewer` argument exits 0 for a `Write` to `.claude/agent-memory/sdd-reviewer/MEMORY.md` and 2 for `src/lib.rs`.
- `sdd-reviewer.md`, `sdd-qa.md` and `sdd-implementer.md` frontmatter has `hooks.PreToolUse`; `.claude/settings.json` has the `sdd-context` `SessionStart` entry and the agreed `permissions.deny` rules. `node .claude/hooks/sdd-context.js <FEATURES_DIR>` prints a `Branch:` line. With the `implementer` argument, the guard exits 2 for `git push` and 0 for `git commit -m x`. Guard smoke test from the target root: `echo '{"tool_name":"Bash","tool_input":{"command":"git push"}}' | node .claude/hooks/sdd-guard.js` exits 2, and the same with `git status` exits 0.
- `grep -rn '{{' <target>/.claude/agents <target>/.claude/skills/rust-qa <target>/docs <target>/CLAUDE.md <target>/AGENTS.md <target>/.claude/settings.json` must find no unrendered placeholder from these templates.
- Report the files created/changed/skipped.

## 9. Finish
Note for the user: the explorer is read-only by its tool list; the reviewer and QA are limited by the `sdd-guard` hook. README "Limits" lists what stays instruction-only.

If the kit was copied to `<target>/.rust-sdd-kit/`, delete that folder.

Tell the user to restart the Claude Code session so the `agent` setting, the env and the new subagents load. After the restart, check the style hooks: ask the orchestrator to send `sdd-explorer` a trivial question and confirm its reply follows the configured caveman level (and that ponytail reaches only the matched agents).

## Update
Re-run steps 1, 2, 3, 6, 8 and 9 with the same answers (ask again only if the user wants changes; offer steps 4, 5 and 7 only if asked). Show the diff of each agent file against the installed one and ask before overwriting local edits.

## Uninstall
With the user's consent: delete `.claude/agents/sdd-*.md`, `.claude/hooks/sdd-*.js` and `.claude/skills/rust-qa/`; remove `"agent": "sdd-orchestrator"`, the step 5 `env`/`enabledPlugins` keys, `worktree.baseRef`, the `sdd-context` `SessionStart` entry and the `permissions.deny` rules the install added from `.claude/settings.json` (keep the rest); remove the "Multi-agent SDD orchestration" section from `CLAUDE.md` and, if the install added them, the "Spec-Driven Development" section of `AGENTS.md` and the `@AGENTS.md` line. Ask whether to keep `.claude/agent-memory/sdd-reviewer/`. Leave `docs/`, feature documents and community skills in place unless the user asks otherwise (`npx skills remove <name>`). Plugins stay; tell the user they can remove them with `claude plugin uninstall <plugin>@<marketplace>`. If the kit was copied to `<target>/.rust-sdd-kit/`, delete that folder. Tell the user to restart the session.
