# STT_Sum_Tag_Trend: Project Context & AI Rules

> **Harness Router (read your adapter first):**
> | Active Harness / Runtime | Adapter File | When to Read |
> | --- | --- | --- |
> | **T3 Code (3-agent orchestration)** | [`t3.md`](t3.md) | Any session using T3 Code `delegate_task`, worktrees, or `[NEON]` / `[DS-FLASH]` / `[HELIUM]` routing |
> | **Antigravity (`agy`)** | [`agy.md`](agy.md) | Native Antigravity tools, `invoke_subagent`, sandbox, and browser subagent |
> | **DeepSeek Harness (`dsh`)** | [`dsh.md`](dsh.md) | DeepSeek Harness runtime, `~/.dsh/` guardrails, and headless profile |
>
> This file owns the **shared** invariants for every harness. Harness-specific dispatch, model bindings, and runtime
> guardrails live only in `t3.md`, `agy.md`, and `dsh.md`. Long-form detail and reasons:
> [`docs/reference/engineering-rules.md`](docs/reference/engineering-rules.md).

## Skills (Single Source of Truth)
All harnesses follow the repo-local **`.agents/skills/`** package (11 skills — never rely on stale global copies):
- **Workflow**: `using-superpowers`, `brainstorming`, `writing-plans`, `coding-flow`, `verification-before-completion`
- **Repo & Review**: `access-control`, `codebase-structure`, `service-pack`, `tla-code-review`, `semgrep-prepush-gate`
- **Voice**: `caveman`

## Session Workflow
**Clock-in**: 1) read only `PROGRESS.md`'s `## Current Status` block, plus the one entry it links when the task
touches it; 2) open `DECISIONS.md`'s by-topic table and read only the one or two `docs/decisions/` files the task
touches; 3) skim [`.agents/memory/MEMORY.md`](.agents/memory/MEMORY.md) for relevant gotcha notes; 4) run
`make check` and `cd server && npx vitest run` (two different jobs); 5) resume from `Open / next`.
**Clock-out**: 1) write `docs/progress/<YYYY-MM-DD>-<slug>.md` (copy the newest entry's shape) and add its row to
`PROGRESS.md` → `## Session log`, newest first; 2) refresh `## Current Status`; 3) when the session made an
architectural, stack, boundary, or operational decision, append it to the matching `docs/decisions/<topic>.md`
and update `DECISIONS.md` (total count, topic `#`, and `## Most recent`); 4) re-run both checks and record
the counts; 5) ask before committing. `PROGRESS.md` `## Current Status` keeps the newest 3–5 sessions, the
verified baseline, and `Open / next`; `## Session log` indexes every `docs/progress/` file permanently, and
individual `docs/progress/` files are tracked and never deleted.

## Coding Flow
Any feature or multi-step change runs [`.agents/skills/coding-flow/SKILL.md`](.agents/skills/coding-flow/SKILL.md):
design + plan, one read-only reviewer subagent, the `VERDICT: APPROVE` gate, then independent file-disjoint slices
(at most 4 implementers per wave). A one-line fix skips it; anything that lands schema, routes, permissions, or a
workflow does not. Harness dispatch bindings live in [`t3.md`](t3.md) (T3 Code 3-agent routing), [`agy.md`](agy.md),
and [`dsh.md`](dsh.md); these repo bindings apply to every harness:
- **Artifacts**: `docs/superpowers/specs/<date>-<slug>.md` + `docs/superpowers/plans/<date>-<slug>.md`.
- **Reviewer**: one read-only reviewer reading BOTH documents and cited source files; every finding is applied or
  answered in the spec's append-only review changelog; four rounds is the ceiling.
- **Gate**: implementation starts only on `VERDICT: APPROVE` — not on "approve with nits".
- **Integration**: the lead reads the final diff and runs `make check` plus the test suite(s) itself; a subagent's
  "tests pass" is a claim, not evidence.

## Assistant Behaviors
- **Voice**: every chat reply follows [`.agents/skills/caveman/SKILL.md`](.agents/skills/caveman/SKILL.md) — answer
  first, ceremony and recap gone, every technical fact kept (code, paths, numbers, errors verbatim); it wins over
  Shape on form; the user's language stays (compress style, not language); invoke skills silently while `caveman`
  is active (omit `"Using [skill] to [purpose]"` preambles; surface skill names only for gate verdicts or blocks);
  plain sentences only to warn, to ask, or before an irreversible step. Off on `"normal mode"`.
- **Language**: mirror the user's input language — English in → English out, Chinese in → Chinese out (Cantonese
  in → Cantonese out); everything committed stays English — code, comments, commits, docs, prompts.
- **Shape**: TL;DR first, then bold lead-ins, tables, numbered steps; enumerate every viable option — structure
  carries payload, never decoration.
- **User-run commands**: raw command only.
- **DRY**: extract at 2–3+ uses into `server/utils/`, `client/src/utils/` or the module; a one-caller helper stays
  behind its module's `index`.
- **Edit**: standalone ad-hoc edits ask the user for approval first. For a user-requested `coding-flow` run,
  slices may start immediately once the reviewer returns `VERDICT: APPROVE` within each slice's allowed-files list
  (unless the active harness adapter tightens this).
- **No invented data**: every figure names its source — Retail Prices API, Microsoft docs, the repo, or the user's
  brief — and a guess is labelled `estimate` with its formula. Never let a plausible number (egress GB, request
  counts, IOPS, concurrency quotas) pass as measured; mark it TBD or retract it.
- **Verify before claiming done**; **subagent cap 4**, run more work in waves of ≤4.

## Architecture & Stack
- **Frontend** React 19 + TS 6 + Vite 8 (ESM) · **Backend** Node + Express 5 + TS 6 (CommonJS), `tsx` dev ·
  **DB** PostgreSQL + Prisma 7 (`@prisma/adapter-pg` + `pg.Pool` mandatory).
- **Cloud**: Azure Blob; Azure OpenAI (GPT-5.6-luna default) or DeepSeek via DB config; Azure (default), BytePlus,
  Qwen, or Deepgram Nova-3 (live) STT — batch and live switchable independently.
- **Vector search**: Qdrant (`VECTORDB_*`) behind tag RAG (`TAG_RAG_MODE`) and live Assist context.
- **Read before grepping**: `project_architecture.md`; [`.agents/memory/MEMORY.md`](.agents/memory/MEMORY.md)
  (gotcha notes); `docs/README.md` indexes every function and component; behaviour docs live in `docs/features/`.

## Codebase Structure Rules
> Full checklist skill: [`.agents/skills/codebase-structure/SKILL.md`](.agents/skills/codebase-structure/SKILL.md).
- **No line-count rule.** A file is split when it holds more than one concern: multiple resources/domains, a read
  and a write pipeline mixed, a large helper block beside the main flow, or a feature change crossing 3+ sections.
  Never add a `max-lines` rule.
- **Multi-concern module = folder**: `<name>/index.ts` (server) or `<name>/index.tsx` (client page/component) is
  the only public surface; parts hold one concern; the index re-exports the existing names so **caller paths never
  change**; no outside file imports a part.
- **Client page/content layer — three pages only:** `Admin`, `Uploads` and `PabxLive` become
  `<Name>/index.tsx` (route, state, data and handlers) + `<Name>/<Name>Content.tsx` (props → JSX; no request, no
  context, no route params, no data-loading effect) + tabs/cards as further parts; Content is mount-tested directly.
  Every other split page uses concern parts without a Content layer.
- **Growth rule**: a second concern becomes a sibling part re-exported from the index in the same change; no new
  flat file may hold two concerns.
- **New code**: `server/routes/<domain>/` · `server/services/<domain>/` · `server/utils/` (2+ modules need it) ·
  `client/src/pages/<Name>/` · `components/<domain>/` · `api/<domain>.ts` · `utils/` (shared, pure) ·
  `hooks/` (2+ components).
- **One-way imports**: server `routes → services → utils/config` (services never import routes; only
  `services`/`routes` import `db.ts`); client `pages → components/api/hooks/utils/context` (components never
  import pages; `utils`/`api` never import components or pages). Four `utils → services` imports currently exist
  (three grandfathered + `utils/accuracy/rows.ts`, tracked for removal in the burn-down plan below) — do not add
  another. No circular imports.
- **Move ≠ behaviour**: a move changes paths and import specifiers only (`git diff -M --summary` renames only, no
  test rewrites, one module, `refactor(<scope>): split <module>`); behaviour gets its own commit and test.
- **Docs move with the code**: update `docs/` links and the `docs/README.md` row in the same commit;
  `make check-docs` gates it.
- **Enforcement**: typecheck, lint, tests and doc links are gated today. **Import-boundary ratchet**: no new
  `services → routes`, `utils → services`, `utils → routes`, `config → services|routes|db`, `components → pages`,
  `utils|api → components|pages`, or outside `reach-into-part` imports; enforced by `scripts/check-boundaries.mjs`
  + `scripts/boundaries.baseline.json` per
  [`docs/superpowers/plans/2026-12-29-boundaries-and-server-any-debt.md`](docs/superpowers/plans/2026-12-29-boundaries-and-server-any-debt.md).
  **Server `no-explicit-any` ratchet**: zero new explicit `any` in server production code (prefer `unknown` +
  narrow guards / Prisma types); lock clean directories to `'error'` in `server/eslint.config.mjs` as each wave
  hits 0.

## Critical Development Patterns
1. **Audio**: `multer` memory storage only; never disk — straight to Azure Blob.
2. **Tags**: write via `applyAiTags()` / `setReviewerTags()` (`services/recordTags/`), never `connectOrCreate`;
   `Tag.usageCount` is derived by `syncTagUsage()`, never incremented; `TREND` is derived from that count by
   `refreshTrendTypes()` and `ISSUE` is never rewritten; normalize before resolving. See
   [`docs/features/record-editing.md`](docs/features/record-editing.md).
3. **Trend**: `runTrendAnalysis()` runs after 10 unanalyzed records; failures are non-blocking warnings.
4. **LLM**: only `getLLMProvider().chat(messages)`; provider is DB-backed (`services/llmConfig.ts`); strip markdown
   fences before `JSON.parse()`.
5. **Prompts**: resolve through `services/promptRegistry/`; an active DB override makes `config/prompts.ts` inert —
   change the fallback and say which layer changed.
6. **BytePlus STT**: only truly verifiable on the deployed Droplet — flag it before claiming done.
7. **Config/env change**: fact-check **both** `.github/workflows/deploy.yml` and its copy `deploy-azure.yml` —
   each in all three places (`envs:`, the `.env` heredoc, the `env:` secrets mapping) — and state it in the response.
8. **Docs that must survive** go in tracked dirs (`docs/progress/`, `docs/decisions/`, `docs/specs/`, `docs/superpowers/`,
   `PROGRESS.md`, `DECISIONS.md`) — never in gitignored ones.
9. **System log**: every automatic pass that can end without a visible effect writes `writeSystemLog()` —
   source + code + detail counts (repair, STT completion recovery, the stuck sweep). A silent no-op is a bug;
   see [`docs/functions/systemLog.md`](docs/functions/systemLog.md).
10. **Access control**: every new feature, route, page, Admin tab, UI action, WebSocket, `/api/v1` endpoint, or
    Prisma model must follow [`.agents/skills/access-control/SKILL.md`](.agents/skills/access-control/SKILL.md) —
    wire permissions/pages in the single server catalogue, guard every handler + tenant/row scope + audit mount,
    gate the client surface, and prove 401/403/200 in tests.

## Commands
- **Tests are the real gate** (`make check` is typecheck + lint + doc links, so it passes on a red suite):
  `cd server && npx vitest run` (a lost worker fork can occur intermittently with no failing test — re-run);
  `cd client && npx vitest run`. Current verified counts live in [`PROGRESS.md`](PROGRESS.md) → `## Current Status`
  (single source of truth). CI shape (no `server/.env`): last measured `2,643 passed / 46 skipped` on 2026-10-15,
  not re-measured. Anything else is a regression — report it.
- **Doc links are enforced** by `make check-docs`: missing target, dead `#anchor`, `#L` past EOF across `docs/`,
  root harness/index files (`AGENTS.md`, `t3.md`, `agy.md`, `dsh.md`, `DECISIONS.md`), `.agents/skills/`, and
  `.agents/memory/`. Out of scope: `PROGRESS.md`, `docs/progress/`, `docs/user_guideline/`, `docs/reviews/`.
- **Cross-platform scripts**: prefer `npm run check`, `npm run check:docs`, and `npm test` (root `package.json`) on
  Windows sandboxes where 32-bit `make.exe` can fail DLL relocation; `Makefile` delegates those targets to npm so
  Linux CI (`make check`) stays unchanged.
- `cd server && npx prisma generate` after schema/migration changes; `make help` lists the other targets.

## Environment
`server/.env.example` is the real template (the root one is stale); every variable is catalogued in
[`docs/reference/environment-variables.md`](docs/reference/environment-variables.md); production needs the three
boundaries in **both** deploy workflows (pattern 7).

## Production Access — READ-ONLY
Read-only, no exceptions: no writes, no `pm2 restart|stop|delete`, no state-changing SQL, no git write, no deploy,
no editing `server/.env`; never print secrets or caller-identifying data. Every change is the user's step; details
live in `.agents/private/production-ssh.md`, which is not on this machine — ask the user.

## Hard Limits
- No production writes (above).
- **Never `git push`** — pushing is the user's step; the deploy workflow is manual (`workflow_dispatch` only since
  2026-11-03), so a push no longer deploys. Commit on a feature branch when asked.
- No `.env` edits except necessary template variables.
- No third-party OpenAI SDK — use `getLLMProvider()`.
- `PROGRESS.md` / `AGENTS.md` / `t3.md` / `agy.md` / `dsh.md` / `DECISIONS.md` are tracked: assume a reader sees
  them; never `git add -f` a gitignored path or copy its content into a tracked file.
