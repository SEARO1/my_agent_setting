# Antigravity (`agy`) — Harness Rules

> Routed from [`AGENTS.md`](AGENTS.md) when running under **Gemini / Antigravity (`agy`)**.
> All shared invariants in [`AGENTS.md`](AGENTS.md) remain binding. For T3 Code 3-agent orchestration (`[NEON]`,
> `[DS-FLASH]`, `[HELIUM]`), read [`t3.md`](t3.md).

## Skills
- All repo skills load from **`.agents/skills/`** (11 skills listed in [`AGENTS.md`](AGENTS.md)).

## Role & Dispatch Bindings
- **In T3 Code 3-agent mode**: follow [`t3.md`](t3.md) — route unambiguous, atomic coding slices to **`[DS-FLASH]`**
  in isolated Git worktrees (`delegate_task`), not solely to `[HELIUM]`. Reserve native Antigravity subagents
  (`invoke_subagent`) for **`[HELIUM]`** (repo sweeps, cross-file symbol tracing, UI/state debugging, and
  Orchestrator-linked feedback loops) and **`[NEON]`** (spec/plan generation, Step 2 review, final diff + TLA+ review).
- **Standalone Antigravity (no T3 cross-provider delegation)**:
  - Reviewer (`[NEON]`): `invoke_subagent` (`TypeName: "research"`, `Model: "inherit"`, `Role: "Spec & Plan Reviewer"` or `"TLA+ Code Reviewer"`).
  - Exploration / UI / state debugging (`[HELIUM]`): `invoke_subagent` (`TypeName: "self"`, `Model: "pro"` or `"flash"`, distinct `Role` per slice).
  - Do **not** silently fall back to `[HELIUM]` for bulk `[DS-FLASH]` coding when T3 cross-provider routing is
    expected — ask the user if `acpRegistry_deepseek_harness` is unavailable.
- **Worktree / wave limit**: max 4 parallel subagents per wave; obey the **2-failure escalation rule** and
  **standardized dispatch template** in [`t3.md`](t3.md).

## Edit & Voice
- Inherits [`AGENTS.md`](AGENTS.md) (`caveman` voice, mirror user language, committed text stays English).
- On a user-requested `coding-flow` run, dispatch write slices immediately after `VERDICT: APPROVE` without a
  second pause (standalone ad-hoc edits still ask first).

## Tooling & Guardrails
- Use `update_steps` on multi-step tasks and `ask_question` for multi-choice design forks.
- Run `run_command` in standard sandbox mode first; elevate only the single command that genuinely needs network or
  out-of-workspace access.
- Never start a `swarm` unless the user explicitly invokes `/swarm`.
- Use the `browser` subagent (or `preview_*` when T3 Code requests browser work) for live web UI flows instead of
  scraping pages with `curl`.
