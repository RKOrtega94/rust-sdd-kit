## Spec-Driven Development
Tool-agnostic rules for any coding agent in this repository. The workflow is in `docs/SDD.md`: `SPEC -> PLAN -> TASKS -> implement -> validate`, with feature documents in `{{FEATURES_DIR}}/<feature>/`.

- Two gates before implementation: the user approves SPEC and PLAN, then separately and explicitly authorizes implementation. Approving documents is not authorization to implement.
- Keep traceability requirement (`RF-*`) -> acceptance criterion (`CA-*`) -> code -> test. Never mark a task done without running its checks; record passed, failed, skipped and blocked checks as they are.
- Checks: build `{{BUILD_COMMAND}}`, targeted tests `{{TEST_COMMAND}}`, full suite `{{FULL_TEST_COMMAND}}`, formatting `cargo fmt --all`. One cargo build or test run at a time (shared `target/`).
- Follow the project's `rust-toolchain.toml`, MSRV (`rust-version`) and lint configuration (`[lints]`, `clippy.toml`); do not change them unless the task says so. Silence a lint only with a stated reason.
- `Result` with typed errors in libraries; no `unwrap()`/`expect()` on fallible input outside tests and proven invariants. New dependencies only when the PLAN names them.
- Never push, publish (`cargo publish`), force, hard-reset or delete work without the user's explicit request. Keep secrets out of code, logs, fixtures and reports.
