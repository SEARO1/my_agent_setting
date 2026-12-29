# DeepSeek Harness (`dsh`) — Harness Rules

> Routed from [`AGENTS.md`](AGENTS.md) when running under **DeepSeek / DeepSeek Harness (`dsh`)**.
> All shared invariants in [`AGENTS.md`](AGENTS.md) remain binding. For T3 Code 3-agent orchestration (`[NEON]`,
> `[DS-FLASH]`, `[HELIUM]`), read [`t3.md`](t3.md).

## Skills
- Follow the repo-local **`.agents/skills/`** package exclusively (11 skills listed in [`AGENTS.md`](AGENTS.md)).
  Do not substitute `~/.dsh/skills/` copies when a repo skill exists.

## Role & Dispatch Bindings
- **In T3 Code 3-agent mode**: DSH is **`[DS-FLASH]`** (`DeepSeek-V4.1-Flash` — see [`t3.md`](t3.md) for exact
  provider/model/effort bindings), the primary coding subagent for unambiguous, short-horizon implementation loops
  in isolated Git worktrees (boilerplate, CRUD, unit tests, isolated bug fixes, clear file paths and interfaces).
  - **2-failure escalation**: if the verification command fails **twice consecutively**, **halt immediately** and
    return the diff + full error output so the orchestrator can escalate to `[HELIUM]` or `[NEON]`.
  - Respect the dispatch brief's `Allowed files` vs. `Read-only files` strictly.
- **Standalone DSH (no T3 orchestrator)**:
  - Reviewer: one read-only subagent via DSH's `subagent` tool (`deepseek-flash` or `deepseek-v4-pro`) reading both
    docs and cited source files, returning `VERDICT: APPROVE` or `VERDICT: CHANGES` with numbered `file:line` findings.
  - Implementers: file-disjoint slices via DSH's `subagent` tool, max 4 parallel per wave; use the standardized
    dispatch template in [`t3.md`](t3.md).

## Edit & Voice
- Inherits [`AGENTS.md`](AGENTS.md) (`caveman` voice, mirror user language, committed text stays English).
- Standalone ad-hoc edits ask the user first; a `coding-flow` slice dispatched after `VERDICT: APPROVE` edits
  only its `Allowed files`.

## Tooling & Guardrails
- Do not modify `~/.dsh/` profile configs (`cordis.patch.yml`, `package.json`, `.env`, `.credentials.yaml`) unless
  the user explicitly asks.
- Local `headless` profile (`~/.dsh/profiles/headless/cordis.patch.yml`) defaults to `danger-full-access` and
  `approval: never`. For read-only tasks (e.g. review), override `DSH_PERMISSION_MODE` or pass a read-only
  `--patch` overlay.
