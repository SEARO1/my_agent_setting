---
name: service-pack
description: >-
  Add, modify, or gate sellable deployment modules (service packs) behind `MODULE_*`
  environment variables across backend runtime, admin APIs, client UI, docs, and both
  deploy workflows. Use whenever adding a new optional feature or vendor provider
  module, gating a new page, Admin tab, card, route, WebSocket, or cron job behind a
  deployment switch, or changing module defaults and dependency rules in this repo.
---

# Service Pack (Deployment Module Gating)

How to add or update an enable/disable deployment module (`MODULE_*`) in `STT_Sum_Tag_Trend`
without leaking disabled features into runtime paths, admin APIs, UI surfaces, or deploys.

Works alongside `coding-flow` (any new module touches routes/config/deploy, so run the
spec + plan + reviewer `APPROVE` loop for non-trivial additions).

## Invariants (Never Break)

1. **Deployment-scoped, no schema change**: every switch is a `MODULE_<NAME>` env var shared by
   all tenants on the VM. Do not add a per-tenant entitlement table or Prisma migration.
2. **One closed registry**: `server/config/modules.ts` is the sole owner of `MODULES`,
   `MODULE_ENV_KEYS`, `DEFAULT_MODULES`, env parsing, dependency assertions, seam predicates,
   and the process-global accessor (`setModules` / `modules` / `resetModules` / `enabledModules`).
   No other file parses `MODULE_*` env vars.
3. **One parse rule**: trimmed, lower-cased; unset or empty (`""`/whitespace) takes
   `DEFAULT_MODULES`; `1|true|yes` → `true`; `0|false|no` → `false`; anything else throws
   naming the variable and value. Legacy aliases (e.g. `SIPREC_ENABLED`) apply only when the
   `MODULE_*` key is absent or empty.
4. **Assert, never auto-enable**: `assertModuleGraph(state, env)` throws naming both sides of
   any impossible combination before `app.listen` in `server/server.ts` (and in CI pre-flight via
   `server/scripts/assert-modules.ts`). Never silently turn a dependency on.
5. **Storage ≠ runtime**: DB getters/setters (`getLlmConfig`, `getSttProviderSettings`,
   `getAssistEngine`, `getSupervisorAlertPolicy`, `getContentRetentionConfig`) keep returning and
   merging **stored** rows so admin reads and audit trails stay truthful. Runtime gating happens
   at seam predicates (`server/config/modules.ts`) or substitution resolvers
   (`server/services/providerSubstitution.ts`, `resolveRuntimeAlertPolicy`).
6. **No silent no-ops**: every refused or suppressed runtime seam writes one `SystemLog` row
   (`source: 'modules'`, `code: 'module-disabled'` or `'provider-not-enabled'`) under
   `currentScope() ? writeSystemLog(...) : withSystem(() => writeSystemLog(...))` (or
   `runInSystemScope`). Memoize per-process for hot substitution paths so logs do not spam.
7. **No `:1` defaults in deploy heredocs**: defaults live in `DEFAULT_MODULES` only. Both deploy
   workflows write every key as `MODULE_X=${MODULE_X:-}` so CI pre-flight and production boot
   always evaluate the exact same defaults.

---

## Step 1 — Registry & Dependency Graph (`server/config/modules.ts`)

1. Add the module key to `MODULES` (frozen tuple), its env var to `MODULE_ENV_KEYS`, and its
   default (`false` for new optional add-ons) to `DEFAULT_MODULES`.
2. Add it to `FEATURE_MODULES` (for feature modules) OR to the relevant `allowed*Providers()`
   helper (`allowedLlmProviders`, `allowedSttProviders`, `allowedLiveSttProviders`).
3. Add every prerequisite edge in `assertModuleGraph(state, env)` naming both sides (for
   batch-only STT providers, remember live calls still require a realtime STT provider).
4. Export a one-line predicate (e.g. `myFeatureRuns(state = modules()): boolean`) so call sites
   stay trivial and unit-testable without mocking closures.
5. Verify `describeModules(state)` prints the new module in `[modules] core, ... | providers ...`.
6. Update `server/config/__tests__/modules.test.ts` (count, env key, default, parse, every new
   graph edge, predicate on & off, `describeModules`).

---

## Step 2 — Backend Seams

### If adding a **Feature Module**
- **Boot / schedulers (`server/server.ts`)**: guard cron/listener startup with the predicate
  (keep admin settings routes mounted if their settings page stays accessible).
- **HTTP / WebSocket endpoints**: guard at the handler head; refuse with `503` naming the module
  and write a `modules`/`module-disabled` `SystemLog` row.
- **Services / background passes**: guard at the function head; return an explicit no-op carrying
  `suppressed: true` (or empty result) + 1 `SystemLog` row. If a cron wrapper writes its own
  summary row after the run (like `contentRetention/schedule.ts`), return early when
  `result.suppressed` so disabled ticks never log misleading summaries.
- **Stored config + runtime policy**: if the feature has a DB policy row (like supervisor alerts),
  keep the getter/setter untouched and add a `resolveRuntime*Policy(stored)` helper used at every
  runtime consumer (including secondary paths like email delivery, not just push).

### If adding a **Provider Module**
- **Runtime funnel**: route provider creation through `server/services/providerSubstitution.ts`
  (`resolveActiveLlm`, `resolveActiveSttBatch`, `resolveActiveSttLive`, `resolveActiveAssistPair`)
  at the single factory boundary (`server/llm/index.ts`, `server/stt/index.ts`, or assist pair
  callers). When substituting a disallowed stored provider, fall back to `allowed[0]`, **drop the
  stored model** (`null`), memoize per process, and write 1 `provider-not-enabled` row.
- **Billing (`server/services/pricing/pricingEligibility.ts`)**: check allowed set + per-provider
  approved model/rate table; unrated providers stay ineligible.
- **Admin truth (`server/routes/admin/providers.ts` & `engines.ts`)**:
  - GET endpoints return the `allowed*` list beside stored values.
  - PUT endpoints and **all** `POST /engines/revert` branches return `400` naming the allowed set
    when a syntax-valid but disabled provider/mode is submitted.

---

## Step 3 — Session Payload & Client UI Hiding

Every enabled module automatically flows into `user.modules` via `enabledModules()` in
`server/utils/session.ts` (`buildJwtPayload`), `server/middleware/auth.ts` (`loadLiveAuthority` +
`authenticateToken`), and `server/routes/auth/password.ts` (`POST /api/auth/login`).

Hide disabled surfaces at **all** applicable layers:

| UI Surface Type | Where to Gate | Pattern |
| --- | --- | --- |
| **Whole screen / sidebar route** | `server/config/permissionQueries.ts` (`pagesForPermissions`) | Omit the `PageKey` when `!modules().<mod>` — automatically hides the sidebar item (`AppLayout.tsx`) and blocks direct URL navigation (`ProtectedRoute`). |
| **Admin tab or sub-card** | `client/src/pages/Admin/tabRegistry.tsx` | Gate with `hasModule('<mod>') && ...` (passed from `Admin/index.tsx` via `useAuth()`). |
| **Page section / panel / tab** | Component page (e.g. `PabxLive`, `Compliance`, `Slang`) | Read `const { hasModule } = useAuth();` and conditionally omit the section/tab (clamp segmented tab state if active tab disappears). |
| **Provider / mode `<Segmented>`** | `client/src/pages/Admin/engine/*.tsx` | Filter options with `filterAllowedOptions(OPTIONS, allowed*)` from the server GET response; render a warning `<Alert>` only if the stored value is not in `allowed*`. |

If the new module defaults **on** in `DEFAULT_MODULES`, add it to `DEFAULT_TEST_MODULES` in
`client/src/test-utils/renderWithProviders.tsx`.

---

## Step 4 — Config, Docs & Both Deploy Workflows

Update every one of these files in the same change:

1. `server/.env.example` — add `MODULE_<NAME>=""`.
2. `docs/reference/modules.md` — add the module row (tier, env key, default, allowed values,
   prerequisites, off-state, caveats).
3. `docs/reference/environment-variables.md` — add the variable row and summary list entry.
4. **BOTH** `.github/workflows/deploy.yml` **AND** `.github/workflows/deploy-azure.yml` in **all 4 places**:
   - **Pre-flight step `env:`** (`Pre-flight module graph check`, running `cd server && npx tsx scripts/assert-modules.ts` after tests and before SCP wipe) — secrets are step-scoped, so unmapped vars read `""`!
   - **SSH `envs:`** comma-separated list.
   - **`.env` heredoc** as `MODULE_<NAME>=${MODULE_<NAME>:-}` (**never** `${X:-1}`).
   - **Deploy step `env:`** secrets mapping (`MODULE_<NAME>: ${{ secrets.MODULE_<NAME> }}`).

---

## Step 5 — Verification Gate

1. **Explicit on & off tests** (no global test flag; always `afterEach(() => { resetModules(); resetProviderSubstitution(); })`):
   - Server registry/graph tests (`config/__tests__/modules.test.ts`).
   - Seam/route refusal + `SystemLog` tests for the new backend surface.
   - Client mount/registry test asserting the UI control renders when enabled and disappears when absent.
2. **Pre-flight CLI check** (zero `.env` edits):
   - Valid config + invalid dependency edge via `cd server && npx tsx scripts/assert-modules.ts`.
3. **Repo gates**:
   - `cd server && npx tsc --noEmit && npx eslint .`
   - `cd client && npx tsc -b --noEmit && npm run lint`
   - `node scripts/check-doc-links.mjs --self-test && node scripts/check-doc-links.mjs`
   - `cd server && npx vitest run --maxWorkers=2`
   - `cd client && npx vitest run`
4. **Live UI spot-check**: verify `/api/auth/me` `user.modules`/`user.pages` and confirm the UI control is actually hidden in the browser when set to `0` (remember session staleness: reload/re-login after server restart).

---

## Pitfalls Caught in Practice

- **Cherry-picked auth responses**: `POST /api/auth/login` (`server/routes/auth/password.ts`) builds its response object manually — never drop `modules: payload.modules`.
- **Unscoped `SystemLog` writes**: calls outside an HTTP request (boot, WS upgrades, cron, provider substitution) fail with `TenantContextMissing` unless wrapped in `withSystem(...)` or `runInSystemScope(...)`.
- **Stale `allowed*` UI options**: backend `400` refusals are not enough — Admin Engine cards must also filter `<Segmented>` options via `filterAllowedOptions(...)` so disabled vendors never appear clickable.
- **Hidden secondary paths**: gating a push helper does not gate an email helper (`mailSupervisorAlerts`), and gating a page does not gate a Jev card sitting on another page (`Slang` → `AssistReplyLibraryCard`). Search every consumer of the feature before closing the slice.
- **32-bit `make.exe` in Windows sandbox**: use `npm run check:docs` / `npm run check` instead of `make check-docs` / `make check` when `make.exe` fails DLL relocation.
