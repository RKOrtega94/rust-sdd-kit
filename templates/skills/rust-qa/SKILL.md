---
name: rust-qa
description: Rust QA playbook. What to test for each kind of change, authorization matrix, regression selection, test-writing rules and defect severity. Use when verifying a Rust change by writing and running tests.
---

# Rust QA playbook

Test the change and its blast radius, not the whole codebase. Scope comes from `git diff` plus a grep for users of each changed item.

## What to test per kind of change
| Kind | Prove |
|---|---|
| domain logic / pure fn | Main path, boundaries (min-1, min, max, max+1), empty input, invalid states and the error variant each returns. Plain `#[test]`; property tests (`proptest`) when the input space is large and the project already uses them. |
| error types / `From` conversions | Each failure maps to the intended variant and message; `?` chains keep the source (`std::error::Error::source`). |
| HTTP handler (axum/actix) | Status codes for success, validation (400/422 with field errors), not found (404), conflict (409); response body and headers, not only the status; authorization matrix below. Call the router in-process (`tower::ServiceExt::oneshot` or the framework's test client). |
| repository / SQL / migration | Against a real database (a test DB or container), never a mock of SQL: migrations apply on an empty schema; constraints map to the right error; queries with paging and ordering return stable pages; vector/full-text queries return the expected top-k on a fixed fixture. |
| async / concurrency | `#[tokio::test]`; time-dependent code with `tokio::time::pause()` and `advance`, never real `sleep`; cancellation and timeout paths; no deadlock under concurrent calls. |
| LLM / agent tool | The tool's contract with a stubbed model or fixed fixture: input schema validation, error on bad arguments, output shape. Live-model behavior is an eval, not a unit test: report it under "Not tested". |
| config / features | Parsing and validation of the changed settings; defaults when absent; `cargo test --no-default-features` / `--features <f>` when a feature gate changed. |
| serde / wire contract | Round-trip, plus decoding a fixed JSON/bytes fixture of the released format, so a rename cannot pass unnoticed. |

## Authorization matrix
For each affected endpoint or guarded operation: anonymous -> 401; authenticated without the right role or scope -> 403; right role -> success; someone else's resource or tenant -> 403 or 404 (no IDOR, no cross-tenant read).

## Regression selection
- Run the tests of the changed modules and of their users (`cargo test <module::path>`; `-p <crate>` in workspaces).
- Widen to the full suite, and say so, when the change touches shared ground: error types, shared domain types, auth middleware, serialization, migrations, feature flags, `build.rs`.
- Doc examples of changed items run with `cargo test --doc`; `cargo nextest` does not run doctests.
- A failing regression test is a defect of the change until proven otherwise.

## Test-writing rules
- One behavior per test; the name states condition and outcome (`rejects_empty_ruc`, `returns_404_when_invoice_missing`).
- Assert the outcome (value, state, emitted event, error variant), not just `is_ok()`.
- Deterministic: injected clock, explicit ids, seeded randomness, no dependency on test order or shared global state; isolate database state per test.
- Unit tests in `#[cfg(test)] mod tests` next to the code; cross-module behavior in `tests/`.
- Reuse existing fixtures and builders; do not add dev-dependencies without approval.
- No database or container available: skip those tests and list them under "Not tested".

## Defect severity
- CRITICAL: security hole (authorization bypass, another tenant's data), data loss or corruption, panic reachable from external input.
- HIGH: wrong result on the main path, broken API or wire contract, failing regression.
- MEDIUM: wrong behavior on an edge case, wrong error variant or status, missing validation.
- LOW: message text, minor inconsistency with no functional effect.
