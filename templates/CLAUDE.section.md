## Multi-agent SDD orchestration
Agents live in `.claude/agents/`; the main session runs as `sdd-orchestrator` (`.claude/settings.json`: `"agent": "sdd-orchestrator"`). Subagents cannot spawn subagents, so only the main-session orchestrator delegates.

| Agent | Model | Role | Tools |
|---|---|---|---|
| `sdd-orchestrator` | {{ORCHESTRATOR_MODEL}} | think, architecture, delegate, decide | Agent(sdd-explorer, sdd-implementer, sdd-reviewer, sdd-qa), Read, Grep, Glob, TodoWrite, Skill |
| `sdd-implementer` | {{IMPLEMENTER_MODEL}} | write specs/code/tests/docs, run checks | Read, Write, Edit, Grep, Glob, Bash, TodoWrite |
| `sdd-explorer` | {{EXPLORER_MODEL}} | explore/read/extract, strictly read-only | Read, Grep, Glob (read-only by tool list) |
| `sdd-reviewer` | {{REVIEWER_MODEL}} | review: spec compliance, then quality; reports findings, never edits | Read, Grep, Glob, Bash (allowlisted by the `sdd-guard` hook: read-only git, cargo checks and tests, cargo deny) |
| `sdd-qa` | {{QA_MODEL}} | on demand: verifies a change by writing tests in `tests/` or `#[cfg(test)]` modules and running them plus regression | Read, Write, Edit, Grep, Glob, Bash (`sdd-guard` hook) |

Extra tools granted at install time are listed in each agent file. Checks: build `{{BUILD_COMMAND}}`, targeted tests `{{TEST_COMMAND}}`, full suite `{{FULL_TEST_COMMAND}}`.

Rules (complement the SDD workflow in `docs/SDD.md`):
1. The orchestrator thinks, decides and coordinates; the implementer writes; the explorer reads; the reviewer reviews and never edits; QA (only when the user asks) writes and runs tests, never production code.
2. Delegation is explicit and by responsibility: goal, scope, files, acceptance criteria, expected output.
3. Reading tasks go to the explorer first; implementation to the implementer first.
4. Architectural decisions stay with the orchestrator. The implementer and the reviewer report inconsistencies instead of resolving them.
5. No agent assumes a task is done without verifying results (tests, diffs).
6. Agents return structured results (files with `path:line`, checks run, open issues).
7. Keep traceability requirement -> spec -> implementation -> test.
8. Two gates before implementation: (a) the user approves SPEC and PLAN; (b) a separate, explicit authorization to implement. Approving documents is not authorization to implement.
9. One cargo build/test run at a time across all agents (shared `target/` lock); agents running in parallel with a run must be told not to run cargo. Exception: parallel implementers in git worktrees (opt-in, `worktree.baseRef: "head"`) have their own `target/` and return their work as commits the user authorized.
11. Hooks in `.claude/hooks/`: `sdd-guard` (allowlist for reviewer and QA, destructive-command denylist for the implementer), `sdd-fmt` (implementer Stop: `cargo fmt --all`), `sdd-context` (SessionStart: branch, uncommitted files, feature status). `permissions.deny` in `.claude/settings.json` keeps secret files away from every agent.
10. Style plugins (caveman, ponytail), when active, shape reports and code size only: SPEC/PLAN/TASKS are written in full sentences, and no RF/CA or its proving test is dropped to keep a change small.
