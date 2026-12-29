---
name: codebase-structure
description: >-
  Enforce this repo's folder-module (`index.ts` / `index.tsx`) architecture, concern-based
  splitting, client Page/Content layer rules, one-way import boundaries, DRY promotion
  threshold, pure-move refactoring discipline, and doc-link synchronization. Use whenever
  creating new modules, splitting or refactoring files, adding a second concern to an
  existing file, reviewing structural diffs, or deciding where new server/client code belongs.
---

# Codebase Structure & Folder-Module Design (`index.ts` / `index.tsx`)

How files, folder modules, imports, and refactors are structured in `STT_Sum_Tag_Trend`.
Canonical long-form reference: [`docs/reference/engineering-rules.md`](../../../docs/reference/engineering-rules.md).

## 1. Split by Concern — Never by Line Count

- **No line-count rule, ever.** Never add a `max-lines` lint rule. Size is a signal, not a verdict.
- Split a file when **any** of these is true:
  1. More than one HTTP resource or domain lives in the file.
  2. A read pipeline and a write pipeline are mixed.
  3. A large helper block sits beside the main flow.
  4. Changing one feature means jumping through 3+ sections of the file.
- Existing flat files that passed the 2026-10-22 concern audit (59 NO-SPLIT + 12 BORDERLINE) are single-concern keeps — re-opening one requires a new concern argument, not a line count.

## 2. Folder-Module Contract (`index.ts` / `index.tsx`)

- **A multi-concern module is a folder whose `index` is the ONLY public surface:**
  - Server: `<name>/index.ts`
  - Client page or component: `<name>/index.tsx`
- **One concern per sibling part:** put each concern in its own sibling file beside `index`.
- **Re-export existing names (caller paths never change):** `index` re-exports every existing named and default export so **no outside caller's import specifier changes**.
- **No reaching into parts:** no file outside the folder may import a sibling part by path — **including tests**. Tests import through the folder's `index` (fix literal-path reads at move time).
- **Growth rule (prevent re-bloating):** adding a second concern to a flat file converts it to a folder module with sibling parts re-exported from `index` **in the same change**. Adding a concern to a folder module adds a sibling part. No new flat file may hold two concerns.

## 3. Client Page → Content Layer (Three Pages Only)

Only the **three fattest pages** carry a dedicated presentational `Content` layer: **`Admin`**, **`Uploads`**, and **`PabxLive`**:

```text
pages/<Name>/
├─ index.tsx            # route, state, data fetching, handlers (container)
├─ <Name>Content.tsx    # props -> JSX only (no fetch, no context, no route params, no loading effects)
└─ <Part>.tsx / <sub/>  # tabs, cards, modals, further concern parts
```

- **Rules for `<Name>Content.tsx`:**
  1. Pure `props -> JSX`: no `fetch`/`jsonFetch`, no `useAuth`/context, no route params, no data-loading effects.
  2. **Mount-tested directly** (`renderWithProviders`) by passing props.
  3. **Only those three pages** — every other split client page uses concern parts without a `Content` layer (avoids pointless prop drilling).
  4. **Never on the server** — server modules split along HTTP resource / workflow / data-access lines behind `index.ts`.

## 4. Where New Code Lives & DRY Threshold

| Change | Home |
| --- | --- |
| HTTP surface for one domain | `server/routes/<domain>/` — one part per resource family, `index.ts` composes the router |
| Server logic for one domain | `server/services/<domain>/` — one part per workflow, `index.ts` re-exports |
| Shared server helper (2+ modules need it) | `server/utils/` — one concern per file |
| Client page that outgrows one concern | `client/src/pages/<Name>/` — `index.tsx` keeps the default export |
| Reusable client component | `client/src/components/<domain>/` — folder only when it grows parts |
| Client request wrapper | `client/src/api/<domain>.ts` |
| Shared pure client logic (2+ features, no React) | `client/src/utils/` |
| Shared client hook (2+ components) | `client/src/hooks/` |

- **DRY promotion rule:** extract to `server/utils/`, `client/src/utils/`, or `client/src/hooks/` only at **2–3+ uses**. A one-caller helper stays inside its module, behind `index`.

## 5. One-Way Import Boundaries

- **Server:** `routes → services → utils / config`
  - `services` never import `routes`.
  - Nothing imports a route except a router aggregator (`routes/index.ts`, `<domain>/index.ts`) or `server.ts`.
  - `config` imports only `./env` and libraries (never `db.ts`, `services/`, or `routes/`).
  - `db.ts` is imported only by `services/`, `routes/`, and `middleware/auth.ts`.
  - **Current `utils → services` leaks (measured 2026-12-29 — do NOT add another):** `server/utils/keywordMatch.ts`, `server/utils/cer.ts`, `server/utils/accuracyManifest.ts` (grandfathered), plus `server/utils/accuracy/rows.ts` (tracked for removal in [`docs/superpowers/plans/2026-12-29-boundaries-and-server-any-debt.md`](../../../docs/superpowers/plans/2026-12-29-boundaries-and-server-any-debt.md)).
- **Client:** `App` / `pages` → `components` / `api` / `hooks` / `utils` / `context`
  - `components` never import `pages`.
  - `utils` and `api` never import `components` or `pages`.
- **No circular imports:** a barrel (`index.ts`) must never import a module that imports that barrel.
- **Boundary & `no-explicit-any` ratchets:**
  - Import boundaries (`services → routes`, `utils → services`, `utils → routes`, `config → services|routes|db`, `components → pages`, `utils|api → components|pages`, outside `reach-into-part`) use `scripts/check-boundaries.mjs` + `scripts/boundaries.baseline.json` per [`2026-12-29-boundaries-and-server-any-debt.md`](../../../docs/superpowers/plans/2026-12-29-boundaries-and-server-any-debt.md).
  - Server production code takes **zero new explicit `any`** (prefer `unknown` + narrow guards / Prisma types); lock clean directories to `'error'` in `server/eslint.config.mjs` as each wave hits `0`.

## 6. Pure Moves, Docs Sync & Review Checklist

- **Move ≠ behaviour:** a structural split changes paths and import specifiers only:
  - `git diff -M --summary` reports renames only.
  - No test rewrites (tests keep passing through the unchanged `index` surface).
  - One module per commit: `refactor(<scope>): split <module>`.
  - Behaviour changes land in their own commit with their own tests.
- **Docs move with the code:** update every `docs/` link and the `docs/README.md` row in the **same commit**; gate with `node scripts/check-doc-links.mjs --self-test && node scripts/check-doc-links.mjs` (or `make check-docs`).

### Pre-Commit Structural Checklist

- [ ] One concern per file; no new flat file mixes two concerns.
- [ ] Every split module exposes a single `index.ts` / `index.tsx` public surface; no outside file or test imports a part directly.
- [ ] Client `Content` layer used only on `Admin`, `Uploads`, or `PabxLive` (and stays pure `props -> JSX`).
- [ ] One-way import direction respected; zero circular imports; no new `utils → services` or `reach-into-part` import.
- [ ] Zero new explicit `any` in touched server production files.
- [ ] Pure moves carry no behaviour change (`git diff -M --summary` renames only).
- [ ] `docs/` links and `docs/README.md` updated; `tsc`, `eslint`, doc-link check, and server/client Vitest green.
