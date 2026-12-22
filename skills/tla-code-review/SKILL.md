---
name: tla-code-review
description: >-
  Post-code TLA+ formal state-machine review for stateful, concurrent, async, or
  high-stakes changes. Run at the end of feature-workflow (after Step 4
  integration, before closing the loop) or after any standalone code change
  touching queues, webhooks, pollers, sweeps, attempt guards, legal hold /
  purge, competing-writer invariants, streaming/WebSocket lifecycles,
  schedulers, or locks. Includes a fast triage gate so pure CRUD, UI, prompt,
  or docs diffs skip cleanly.
---

# TLA+ Post-Code Review

Formal state-machine audit run **after code is written** — either at the end of
`feature-workflow` Step 4 (after the lead reads the integrated diff, before
closing the loop) or after standalone implementation work.

If the repository defines repo-specific triage paths or harness bindings in
`AGENTS.md` (and `agy.md` / `dsh.md`), follow those alongside this skill. This
review catches interleaving, stale-write, partial-failure, and stuck-state bugs
that line-by-line diff review and single-threaded unit tests miss.

## Step 0 — Fast Triage (Mandatory)

Do not model everything. Decide in one pass whether this diff needs TLA+:

**RUN** if the diff creates or modifies ANY of:
1. **Async pipelines, queues, webhooks, pollers, sweeps, or attempt/version guards**
   (job state machines, callback completion vs timeout recovery, CAS/versioned updates).
2. **Destructive, legal-hold, retention, purge, or compliance state machines**
   (irreversible deletes, hold precedence, multi-step cleanup across DB + blob/vector stores).
3. **Competing-writer provenance or derived-count invariants**
   (multiple writers mutating shared entities, derived counters, or materialized flags).
4. **Streaming, WebSocket, session revocation, or live-call finalization lifecycles**
   (connect/auth/re-check/disconnect races, partial flush + finalization).
5. **Background schedulers, cron jobs, chained waves, locks, or idempotency**
   (workers, mutexes, retry loops, deduplication windows).

**SKIP** if the diff is pure CRUD, UI/layout, CSS, prompt wording, deterministic
text normalizers, or docs-only:
- Record `TLA+ review: skipped (no stateful/concurrent protocol touched)` in the
  review summary or progress entry and stop.

## Step 1 — Extract the State Machine from the Actual Diff

Model the **implemented code**, never only the design doc. Inspect `git diff`
and every touched module, then list:

1. **Actors:** every concurrent caller or timer that can touch the same rows or
   external state (HTTP handler, webhook callback, poller tick, sweep job,
   retry/reopen, reviewer/admin edit, WebSocket disconnect).
2. **State variables:** DB status enums, attempt/version/timestamp columns,
   flags/holds, queue rows, and external side effects (object storage, vector
   DB, webhook state, caches).
3. **Atomic actions:** each DB transaction, conditional `updateMany`/CAS guard,
   or single-step external call. Mark any multi-query **check-then-act** sequence
   outside a transaction as two separate non-atomic actions — that is where
   races hide.
4. **Failure & retry edges:** process crash between external I/O and DB writes,
   duplicate or out-of-order webhook/callback, timeout + sweep firing mid-write,
   partial batch failure, or silent no-op.

## Step 2 — Write or Update a Minimal `.tla` + `.cfg` Spec

Store specs in tracked documentation so they survive fresh clones (e.g.
`docs/specs/tla/<subsystem>.tla` and `docs/specs/tla/<subsystem>.cfg`):

Keep the model small, abstract, and finite:
- **Bounded constants:** 1–2 records, 2 attempts, 2 workers. Never model
  unbounded integers, strings, or payloads — avoid TLC state explosion.
- **Required sections:**
  - `TypeOK` (type invariant over all variables).
  - `Init` (legal starting states).
  - `Next` (disjunction of every atomic action plus failure/crash steps).
  - **Safety invariants** (what must **never** happen — e.g. `NoStaleOverwrite`,
    `HeldNeverDestroyed`, `DerivedCountMatchesActive`, `RevokedSessionRejected`).
  - **Liveness properties** with explicit fairness (`WF_vars` / `SF_vars`) where
    stuck states matter (e.g. `EventuallyTerminal`).
- **Action-to-code traceability:** add a comment header mapping each TLA+ action
  name to its exact source `file:line` so reviewers can audit alignment.

## Step 3 — Check Model & Code Alignment

First check whether Java + TLC are available on the machine:
```powershell
Get-Command java, tlc, sany -ErrorAction SilentlyContinue
```

### Path A — `SANY` and `TLC` available (`tlc` on PATH or `TLA2TOOLS_JAR` set)
1. Run `SANY` to validate syntax and module resolution.
2. Run `TLC` against `docs/specs/tla/<subsystem>.cfg`.
3. Record the **exact** tool output: states generated, distinct states, and
   `0 errors` (or the minimal counterexample trace).
4. Still check **spec-to-code drift**: confirm every precondition and atomic
   step in `.tla` is actually enforced atomically in the implementation.

### Path B — Java / TLC not installed locally
Never invent or estimate TLC state counts.
1. Record explicitly: `TLC: not run (java/tla2tools.jar unavailable locally)`.
2. Dispatch **one read-only adversarial reviewer subagent** using the active
   harness binding:
   - Antigravity (`agy.md`): `invoke_subagent` with `TypeName: "research"`,
     `Model: "inherit"`, `Role: "TLA+ Code Reviewer"`.
   - DeepSeek Harness (`dsh.md`): read-only `subagent`.
3. Send a self-contained brief containing:
   - the `.tla` + `.cfg` paths and the list of implemented `file:line` paths;
   - the safety and liveness invariants to attack;
   - instructions to hunt four specific defect classes:
     1. **Spec-to-code drift:** an action modeled as atomic in `.tla` that is
        non-atomic check-then-act in code, or a missing conditional `where` guard.
     2. **Interleaving counterexample:** a concrete step-by-step trace of actors
        that violates a safety or liveness invariant.
     3. **Missing failure edge:** crash between external I/O and DB write,
        webhook replay, partial batch run, or out-of-order callback.
     4. **Silent no-op:** an automatic pass or guard that can terminate without
        visible effect and without writing the repo's expected audit/system log.
   - required output format: `VERDICT: PASS` or `VERDICT: FINDINGS`, then
     numbered findings (`severity`, `invariant`, `file:line`, step-by-step
     `trace`, and concrete `fix`). Tell it not to edit files.

*(To enable Path A later, install a JDK and `tla2tools.jar`, then expose `tlc`
on `PATH` or set `TLA2TOOLS_JAR`.)*

## Step 4 — Disposition, Fix & Regression Tests

1. **Verify every finding** against the code before editing. Answering a false
   positive with a concrete `file:line` reason is valid; silently ignoring a
   finding is not.
2. **Fix confirmed bugs** in the implementation (and update the `.tla` spec if
   the intended protocol changed).
3. **Lock in a regression test** (using the repo's test runner) for every
   confirmed counterexample: reproduce the exact interleaving, stale-attempt
   race, duplicate callback, or partial-failure sequence discovered during review.
4. **Re-run the real gates** after any fix:
   - repo typecheck, lint, doc-link check, and test suites;
   - re-run `TLC` if on Path A.
5. **Record the outcome** in the progress entry or reply summary:
   - Status: `PASS`, `FINDINGS fixed (<N>)`, or `skipped (<reason>)`.
   - Tool status: exact TLC counts or `TLC: not run (java/tla2tools.jar unavailable locally)`.
   - Spec path (`docs/specs/tla/<subsystem>.tla`) and regression test paths.

## Red Flags

- Running TLA+ on a pure CSS/UI or simple CRUD diff (wasted tokens).
- Modeling the design doc instead of reading the actual implemented `git diff`.
- Writing an atomic TLA+ action when the code does a read followed by an
  unguarded write outside a transaction/CAS guard.
- Reporting TLC pass/state counts without actually executing TLC.
- Fixing a race without adding a regression test that reproduces the counterexample.
