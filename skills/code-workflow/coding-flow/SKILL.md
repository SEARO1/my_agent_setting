---
name: coding-flow
description: >-
  The gated feature loop: design plus plan, a reviewer subagent that must return
  APPROVE before any code, then independent slices built by at most four
  implementer subagents, then the lead runs the gates itself. Use it whenever a
  change lands schema, routes, permissions or a workflow, and for any request
  like "build this feature", "design X", "write the plan", "review my plan",
  "split this into tasks", "multi-step change", or "is this feature done yet".
  Also use it when resuming such work, to decide what step it is on and whether
  the loop has actually closed.
---

# Coding Flow

Four steps, in order. A one-line fix skips all of it; anything that lands schema, routes,
permissions or a workflow runs the whole loop.

Repo bindings live in `AGENTS.md` (shared invariants) plus the active harness file
(`t3.md` for T3 Code 3-agent orchestration, `agy.md` for Antigravity, `dsh.md` for
DeepSeek Harness). Those files win on harness mechanics — subagent dispatch, models,
effort modes, and approval rules — and this skill supplies the loop and the reasons
behind it. Pair with `.agents/skills/access-control/SKILL.md` (for any new route, page,
permission, tab, WebSocket, `/api/v1` endpoint, or Prisma model),
`.agents/skills/service-pack/SKILL.md` (for any new `MODULE_*` feature or provider switch),
`.agents/skills/tla-code-review/SKILL.md` (post-code state-machine review after Step 4 integration), and
`.agents/skills/semgrep-prepush-gate/SKILL.md` (pre-push Semgrep Code & Supply Chain gate after Step 4 integration).

1. Design + plan, before code.
2. A reviewer subagent attacks both documents.
3. `VERDICT: APPROVE` is the gate.
4. Code in slices, at most four subagents at once, then the lead verifies.

## Why

1. A plan is cheap to change and the code it produces is not. The cheapest place to
   find a design hole is a paragraph, not a migration.
2. A reviewer that has not been asked to attack will summarise. Give it the docs, the
   rules that bind the change, and the demand for numbered findings with `file:line`.
3. Reviewers are wrong sometimes, and confidently. Verify each finding against the
   code before applying it. Answering a finding with a reason is a valid disposition;
   applying a wrong one is a new bug with a citation.
4. Parallel implementers without slices fight over the same files. A slice owns its
   files, its tests and its commit, so four can run at once without coordination.
5. "Tests pass" from a subagent is a claim, not evidence. The lead runs the gates.

## Step 1 — Design, then plan

Use the `brainstorming` skill (`.agents/skills/brainstorming/SKILL.md`) first to settle
intent before writing any spec, plan, or code:

1. **Classify & align with the user:** classify the task (`Spike` / `Bounded` /
   `Architectural`), ask clarifying questions on open forks, state who asks for this,
   what fails today, and which alternatives are rejected, and get the user's approval on
   **intent and approach** (`brainstorming`'s `<HARD-GATE>`).
2. **Scope boundary (overrides `brainstorming`'s `Bounded` shortcut):** a pure `Spike` or
   a one-line fix stays on `brainstorming` and skips `coding-flow`. Anything that
   lands schema, routes, permissions, or a workflow MUST enter the full `coding-flow`
   loop below even if it looks bounded.
3. **Single combined reviewer (replaces `brainstorming`'s separate spec-reviewer):** once
   the user approves intent, write BOTH artifacts together (using `writing-plans`
   discipline for the plan) and send them to Step 2's single combined read-only reviewer.
   Under T3 Code (`t3.md`) and Antigravity (`agy.md`), `VERDICT: APPROVE` from Step 2 is
   the implementation gate — dispatch Step 4 slices immediately without pausing for a
   second user approval.

Then produce two artifacts in the repository's docs tree:

| artifact | path | must contain |
| --- | --- | --- |
| spec | `docs/superpowers/specs/<date>-<slug>.md` | the gap in **measured** facts, the decision, the rules, what is answered rather than applied, out of scope, and how each claim will be verified |
| plan | `docs/superpowers/plans/<date>-<slug>.md` | slices as file-level steps, the tests each slice adds, the commands to run, the order, and the rollback |

One plan file is not enough: the reviewer needs to see what will be *verified*, not just
what will be built. Mark every claim about current behaviour with a `file:line` — a spec
that says "the route throws" without naming the line has already cost the reviewer a hunt.

## Step 2 — The reviewer gate

Dispatch one read-only reviewer subagent using the active harness binding (`t3.md` →
`[NEON]` / `gemini-4-neon`; `agy.md` → `invoke_subagent` with `TypeName: "research"`,
`Model: "inherit"`; `dsh.md` → read-only `subagent`). Send it **both** documents and a
self-contained brief, because it does not share your context:

- the repo and stack, in two sentences;
- the rules that bind this change (`AGENTS.md` invariants, import direction, tenancy/auth
  rules, module-gating rules, test commands);
- the files it should read to check the doc's claims;
- the output format: `VERDICT: APPROVE` or `VERDICT: CHANGES`, then numbered findings,
  each with severity, `file:line`, one sentence of what is wrong, and the fix.

Tell it not to edit files and not to restate the documents. Cap the findings if the
reviewer tends to ramble; a short list of real problems beats an exhaustive one.

Then **every finding gets a disposition in the spec's review changelog**: applied, or
answered with the reason it is wrong or out of scope. Keep the changelog append-only and
per round, so the next round can see what was already decided and why.

## Step 3 — The gate

Implementation starts only after `VERDICT: APPROVE`. Not "approve with nits that I will
handle", not "the findings were minor so I started anyway". If the reviewer returned
`CHANGES`, apply and re-dispatch.

**Stop rule.** Two or three rounds is normal; four is the ceiling. When the findings
collapse into test-recipe corrections — a mock is missing a method, a file path is one
level off, an import is now unused — apply them and start coding. That is not the design
being wrong, it is the plan being underspecified at the level of keystrokes. Say so in the
changelog and move. A review loop longer than the implementation is a loop that has
stopped buying anything.

## Step 4 — Code with subagents, in waves

Split the plan into slices that do not share files. Run at most four implementers at
once; more work is a second wave. In T3 Code (`t3.md`), route unambiguous atomic coding
slices to **`[DS-FLASH]`** in isolated Git worktrees (halt and escalate after **2
consecutive verification failures**), keep **`[HELIUM]`** for sweeps/cross-file tracing/UI
debugging, and require **`[NEON]`** for final diff + TLA+ review per worktree before
merge. Use the standardized dispatch template in `t3.md`. Give each one:

- the exact files it owns, and the interfaces it must not change;
- the tests to add, and the command that runs them;
- the instruction to run it and report the counts, not the intention.

Then the lead integrates. Read the final diff yourself — a run of green suites does not
tell you whether the diff is the one that was planned. Run typecheck, lint, doc links, and
the server/client test suites with your own hands. Expect existing tests to break: a route
that changes behaviour breaks the fixture that asserted the old one, and updating those
fixtures is part of the slice, not fallout.

Before closing the loop, run BOTH post-code gates on the integrated diff:
1. `.agents/skills/tla-code-review/SKILL.md` Step 0 triage: run the full TLA+ post-code review when the diff touches stateful, concurrent, async, or destructive workflows; otherwise record it as skipped.
2. `.agents/skills/semgrep-prepush-gate/SKILL.md` Step 0 triage: run the triggered Supply Chain / CI-Docker / Semgrep Code tracks (or skip on pure docs/UI-copy diffs) to keep Semgrep CI findings near zero before pushing.

## What a slice owns

A slice is one commit. Its message says what changed and why the previous behaviour was
wrong. Never push; pushing is the user's step. Ask before committing unless the user
already told you to.

## Closing the loop

- a `docs/progress/<date>-<slug>.md` entry, copied in shape from the newest one;
- the `PROGRESS.md` index row and the `## Current Status` block refreshed;
- when the feature introduced an architectural, stack, boundary, or operational decision, append it to the matching `docs/decisions/<topic>.md` and refresh `DECISIONS.md` (counts + `## Most recent`);
- the gates **re-measured**, with real counts in the entry, and any flake named as a
  flake with the evidence that it is one;
- every deferred item written down with its reason, so the next session does not
  rediscover it.

## Red flags

- a spec edited after coding started, with no changelog line saying why;
- a slice with no test, or a test that asserts the mock;
- counts in the progress entry that nobody ran;
- the reviewer and the implementer are the same agent in different hats;
- a feature "done" with an open item that the acceptance criteria actually require.
