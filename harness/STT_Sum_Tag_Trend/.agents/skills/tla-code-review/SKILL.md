---
name: tla-code-review
description: >-
  Post-code TLA+ formal state-machine review for stateful, concurrent, async, or
  high-stakes changes. Run at the end of coding-flow (after Step 4
  integration, before closing the loop) or after any standalone code change
  touching queues, webhooks, pollers, sweeps, attempt guards, legal hold /
  purge, competing-writer tag invariants, SIPREC/live finalization, schedulers,
  or locks. Includes a fast triage gate so pure CRUD, UI, prompt, or docs diffs
  skip cleanly.
---

# TLA+ Post-Code Review

Formal state-machine audit run **after code is written** — either at the end of
`coding-flow` Step 4 (after the lead reads the integrated diff, before
closing the loop) or after standalone implementation work.

Repo bindings live in `AGENTS.md` (shared invariants) plus the active harness
file (`t3.md` for T3 Code 3-agent orchestration, `agy.md` for Antigravity,
`dsh.md` for DeepSeek Harness). This skill
catches interleaving, stale-write, partial-failure, and stuck-state bugs that
line-by-line diff review and single-threaded unit tests miss.

## Step 0 — Fast Triage (Mandatory)

Do not model everything. Decide in one pass whether this diff needs TLA+:

**RUN** if the diff creates or modifies ANY of:
1. **Async pipeline, queues, webhooks, pollers, sweeps, or attempt guards:**
   `server/services/sttJobs/`, `server/services/sttWebhook/`,
   `server/routes/stt/`, `server/services/audioProcessor.ts`,
   `server/services/analysisPersistence.ts`, `server/services/sweepService.ts`.
2. **Destructive, legal-hold, retention, or compliance state machines:**
   `server/services/tenderPurge/`, `server/services/auditLog/auditRetention.ts`,
   `server/services/complianceRules/`.
3. **Competing-writer provenance or derived-count invariants:**
   `server/services/recordTags/` (`applyAiTags`, `setReviewerTags`,
   `syncTagUsage`, `refreshTrendTypes`).
4. **Streaming, WebSocket, SIPREC, or live-call finalization lifecycles:**
   `server/siprec/`, `server/services/liveCallFinalize/`, live Assist/PABX
   session state.
5. **Background schedulers, cron jobs, chained waves, locks, or idempotency:**
   `server/services/networkSyncService/`, `server/services/trendAnalysis/`, or
   any new background worker, queue, mutex, or retry loop.

**SKIP** if the diff is pure CRUD, React UI/layout, CSS, LLM prompt wording,
deterministic text normalizers, or docs-only:
- Record `TLA+ review: skipped (no stateful/concurrent protocol touched)` in the
  review summary or `docs/progress/<date>-<slug>.md` entry and stop.

## Step 1 — Extract the State Machine from the Actual Diff

Model the **implemented code**, never only the design doc. Inspect `git diff`
and every touched module, then list:

1. **Actors:** every concurrent caller or timer that can touch the same rows or
   external state (HTTP handler, webhook callback, poller tick, stuck-record
   sweep, retry/reopen, reviewer edit, WebSocket disconnect).
2. **State variables:** DB status enums, attempt/version columns (such as
   `expectedAttempt`), flags/holds, queue rows, and external side effects (Azure
   Blob, Qdrant, webhook state).
3. **Atomic actions:** each Prisma transaction, conditional `updateMany` guard,
   or single-step external call. Mark any multi-query **check-then-act** sequence
   outside a transaction as two separate non-atomic actions — that is where
   races hide.
4. **Failure & retry edges:** process crash between Blob/DB/Qdrant writes,
   duplicate or out-of-order webhook, timeout + sweep firing mid-write, partial
   batch failure, or silent no-op.

## Step 2 — Write or Update a Minimal `.tla` + `.cfg` Spec

Store specs in tracked documentation so they survive fresh clones:
- `docs/specs/tla/<subsystem>.tla`
- `docs/specs/tla/<subsystem>.cfg`

Keep the model small, abstract, and finite:
- **Bounded constants:** 1–2 records, 2 attempts, 2 workers. Never model
  unbounded integers, strings, or payloads — avoid TLC state explosion.
- **Required sections:**
  - `TypeOK` (type invariant over all variables).
  - `Init` (legal starting states).
  - `Next` (disjunction of every atomic action plus failure/crash steps).
  - **Safety invariants** (what must **never** happen — e.g. `NoStaleOverwrite`,
    `HeldNeverDestroyed`, `UsageCountMatchesActive`, `IssueNeverRewritten`).
  - **Liveness properties** with explicit fairness (`WF_vars` / `SF_vars`) where
    stuck states matter (e.g. `EventuallyTerminal`).
- **Action-to-code traceability:** add a comment header mapping each TLA+ action
  name to its exact TypeScript `file:line` so reviewers can audit alignment.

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
   step in `.tla` is actually enforced atomically in the TypeScript/Prisma code.

### Path B — Java / TLC not installed locally
Never invent or estimate TLC state counts (`AGENTS.md` — No invented data).
1. Record explicitly: `TLC: not run (java/tla2tools.jar unavailable locally)`.
2. Dispatch **one read-only adversarial reviewer subagent** using the active
   harness binding:
   - T3 Code (`t3.md`): **`[NEON]`** (`antigravity` / `gemini-4-neon`,
     `thought_level: "xhigh"` or `"high"`).
   - Antigravity (`agy.md`): `invoke_subagent` with `TypeName: "research"`,
     `Model: "inherit"`, `Role: "TLA+ Code Reviewer"`.
   - DeepSeek Harness (`dsh.md`): `subagent` (read-only).
3. Send a self-contained brief containing:
   - the `.tla` + `.cfg` paths and the list of implemented `file:line` paths;
   - the safety and liveness invariants to attack;
   - instructions to hunt four specific defect classes:
     1. **Spec-to-code drift:** an action modeled as atomic in `.tla` that is
        non-atomic check-then-act in Prisma/TS, or a missing `where` guard.
     2. **Interleaving counterexample:** a concrete step-by-step trace of actors
        that violates a safety or liveness invariant.
     3. **Missing failure edge:** crash between external I/O and DB write,
        webhook replay, partial batch run, or out-of-order callback.
     4. **Silent no-op (`AGENTS.md` pattern 9):** an automatic pass that can end
        without visible effect and fails to call `writeSystemLog()`.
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
3. **Lock in a Vitest regression test** for every confirmed counterexample:
   reproduce the exact interleaving, stale-attempt race, duplicate webhook, or
   partial-failure sequence discovered during TLA+ review.
4. **Re-run the real gates** after any fix:
   - `make check`
   - `cd server && npx vitest run` (and `cd client && npx vitest run` if client
     files changed)
   - Re-run `TLC` if on Path A.
5. **Record the outcome** in the `docs/progress/<date>-<slug>.md` entry (or
   reply summary for standalone changes):
   - Status: `PASS`, `FINDINGS fixed (<N>)`, or `skipped (<reason>)`.
   - Tool status: exact TLC counts or `TLC: not run (java/tla2tools.jar unavailable locally)`.
   - Spec path (`docs/specs/tla/<subsystem>.tla`) and regression test paths.

## Red Flags

- Running TLA+ on a pure CSS/UI or simple CRUD diff (wasted tokens).
- Modeling the design doc instead of reading the actual implemented `git diff`.
- Writing an atomic TLA+ action when the Prisma code does `findUnique` followed
  by an unguarded `update`.
- Reporting TLC pass/state counts without actually executing TLC.
- Fixing a race without adding a Vitest test that reproduces the counterexample.
