---
name: access-control
description: >-
  Wire, update, or audit RBAC permissions, page gates, Admin tabs, tenant/department
  isolation, row-level record/call visibility, WebSocket authority, external API
  scopes, and mutation audit coverage in this repo. Use proactively whenever
  developing or reviewing ANY new feature, HTTP route, screen/page, Admin tab, UI
  action button, WebSocket, `/api/v1` endpoint, or Prisma model so access control
  is never forgotten or left drifting.
---

# Access Control (RBAC, Page Gates & Isolation)

How to wire access control for every new or modified feature in `STT_Sum_Tag_Trend`
so routes, screens, Admin tabs, row-level visibility, tenant boundaries, and audit
trails never ship unguarded or drift apart.

- **Access control vs Service Pack**: this skill owns *who* inside a tenant or platform
  may view or act (permissions, roles, pages, tenancy, departments, API scopes).
  Deployment-wide on/off switches (`MODULE_*`) belong to `service-pack`
  (`.agents/skills/service-pack/SKILL.md`) — the two stack cleanly when a feature is
  both sellable and permission-gated.
- **Coding flow**: anything adding permissions, routes, or schema changes runs
  the `coding-flow` spec + plan + reviewer `APPROVE` gate; treat the checklist
  below as a required section of every feature spec and review.

---

## Decision Matrix — Which Gate Does This Feature Need?

| Feature Shape | Right Gate | Where It Lives |
| --- | --- | --- |
| Fits an existing duty (e.g. customer field config under customer management) | **Reuse existing `Permission`** | `server/config/permissions.ts` (`ALL_PERMISSIONS`) |
| New user-facing duty, segregation of duties (view vs manage, read vs edit, alert audience), or new Admin tab that a tenant should grant independently | **Add tenant `Permission`** | `ALL_PERMISSIONS` + `PERMISSION_CATALOG` (auto-appears in Admin → Roles) |
| Cross-tenant operator act (managing tenants, routing phone numbers across tenants) | **Use `PLATFORM_PERMISSIONS`** (`platform.viewAllTenants` / `platform.manageTenants`) | `server/config/platformPermissions.ts` (**never** in `ALL_PERMISSIONS`) |
| Own-account self-service only (profile, `/api/auth/me`, logout) | **Bare `requireAuth()`** | `server/middleware/auth.ts` |
| External machine integration under `/api/v1` | **`ApiScope` + `requireApiKey(...)`** | `server/services/apiKeyRules/scopes.ts` + `server/middleware/apiKeyAuth.ts` |
| Machine callback with no user session (e.g. Azure STT webhook) | **Explicit cryptographic auth (HMAC) + documented exemption** | Route handler + `EXEMPT` in `auditMountCoverage.test.ts` |

---

## Invariants (Never Break)

1. **One permission & page catalogue**: `server/config/permissions.ts` (`ALL_PERMISSIONS`,
   `PAGE_KEYS`), `server/config/permissionCatalog.ts` (`PERMISSION_CATALOG`), and
   `server/config/permissionQueries.ts` (`normalizeRolePermissions`, `pagesForPermissions`,
   `pagePermissions`) are the sole owners of what permissions exist and which screens they
   open. Never duplicate a screen's permission list in the client (`App.tsx`, `AppLayout.tsx`,
   `Admin/index.tsx`).
2. **One screen, one gate (no restated implied pages)**: `PermissionDefinition.pages` lists
   only screens opened **on its own**. If permission `A` has `implies: ['B']` and `B` already
   opens page `X`, `A` must **not** list `X` in `pages` (`permissions.test.ts` fails if it does).
3. **Live DB authority, fail-closed**: `requireAuth()` calls `loadLiveAuthority()` on every
   request — never trusting JWT claims for `permissions`, `pages`, `tenantId`, or
   `isPlatformTenant`, with no per-process cache. Unknown `PageKey` values evaluate to `false`
   for everyone, Super Admin included. Built-in Super Admin roles auto-refresh on boot
   (`refreshBuiltInPermissions` in `server/server.ts`) and per-tenant seed (`seedBuiltInRoles`).
4. **Platform ceiling is derived, never stored**: `PLATFORM_PERMISSIONS` never enters
   `ALL_PERMISSIONS` or `PERMISSION_CATALOG`. `effectivePermissions()` appends it **only** when
   both `isPlatformTenant === true` and `role.isPlatform === true`. `server/routes/admin/roles.ts`
   refuses (`400`) any role create/update attempting to store a `platform.*` key.
5. **Strict tenant boundary**: every Prisma model with `tenantId` must declare non-null
   `tenantId String` and be registered in `TENANT_OWNED` + `TENANT_OWNED_COUNT` (and
   `BOOK_OWNED` if shared with the customer-book owner) in `server/services/tenancy/models.ts`.
   Never import `systemDb` outside `ALLOWED_SYSTEM_DB_IMPORTERS` or run raw SQL outside
   `ALLOWED_RAW_SQL_FILES`. Never trust `req.body.tenantId`.
6. **Row-level record & call visibility**: every handler reading, counting, aggregating, or
   mutating `AudioRecord` or `LiveCallSession` must enforce `server/services/recordAccess.ts`
   (`recordVisibilityWhere` / `canAccessRecord` / `callVisibilityWhere`), composing both the
   department wall (`records.viewAllDepartments`, `records.viewUnassigned`) and PABX extension
   scoping (`pabx.viewAll`).
7. **Audit & CSRF coverage**: state-changing browser routes sit behind `sameOriginGuard()` in
   `server/server.ts`. Every mounted API router must either wrap mutations with
   `auditMutations(...)` or write explicit `recordAudit(...)` calls with a documented `EXEMPT`
   entry in `server/middleware/__tests__/auditMountCoverage.test.ts`.
8. **UI hiding is UX, never security**: every disabled/hidden button, tab, or route on the
   client must have a matching backend guard (`requireAuth(...)` / `hasPermission(req, ...)`).

---

## Step 1 — Permission & Page Catalogue (`server/config/`)

Skip to Step 2 if reusing an existing permission with no new screen or Admin tab.

1. **Add permission key** in `server/config/permissions.ts` → `ALL_PERMISSIONS`
   (naming convention: `<domain>.view`, `<domain>.manage`, `<domain>.<verb>`, e.g.
   `reports.reconciliation`). Document why it is separate (segregation of duties / scope).
2. **Add catalogue entry** in `server/config/permissionCatalog.ts` → `PERMISSION_CATALOG`:
   - `key`, human-readable `label`, `group` (e.g. `Records`, `Analytics`, `Admin`, `Administration`, `Customers`, `Compliance`, `PABX`).
   - `implies`: attach prerequisite read right when a manage/action key needs it (e.g. `manage` → `view`).
   - `pages`: list only screens this key opens on its own (never restate implied pages).
   - **Admin tab rule**: if this permission gates a tab in `client/src/pages/Admin/tabRegistry.tsx`,
     `pagesForPermissions([perm])` **must** include `'admin'` (either directly via `pages: ['admin']`
     or through `implies`) — unless it is a `platform.*` key.
3. **If adding a new top-level screen**:
   - Add its key to `PAGE_KEYS` in `server/config/permissions.ts`.
   - Attach it to the owning permission(s)' `pages` in `PERMISSION_CATALOG`.
   - Wire `<ProtectedRoute page="<key>">` in `client/src/App.tsx` and `{ page: '<key>', ... }`
     in `client/src/components/AppLayout.tsx`.
   - Check `server/services/__tests__/pageAccessUi.test.ts` (every `PAGE_KEY` must be routed and
     in the sidebar unless explicitly exempted like `pabxSettings`).
4. **Role editor**: `GET /api/admin/permissions` serves `PERMISSION_CATALOG`, and
   `client/src/pages/Admin/RolesTab.tsx` renders checkboxes and `implies` dependencies
   automatically — do **not** hardcode permissions in the client role editor.
5. **Update catalogue tests**: update exact key lists and page mappings in
   `server/config/__tests__/permissions.test.ts`.

---

## Step 2 — Backend Routes, Middleware, Tenancy & Audit

Apply every check that matches your feature:

1. **Route guard (`server/routes/...`)**:
   - Guard **every** endpoint with `requireAuth('perm')` or `requireAuth(['permA', 'permB'])`
     (OR logic). For routes whose access equals a whole screen, derive from
     `requireAuth(pagePermissions('<pageKey>'))` (pattern: `server/routes/pricing.ts`).
   - For privileged sub-behaviours inside a shared route (e.g. unredacted export `pii.viewRaw`,
     optional edit branch), check `hasPermission(req, '<perm>')` from `server/middleware/auth.ts`.
   - Never leave a new non-self-service endpoint on bare `requireAuth()`.
2. **Multipart uploads (`multer`)**:
   - Always wrap `multer` middleware with `resumingTenantScope(...)` (`server/middleware/tenantScope.ts`)
     **after** `requireAuth(...)`. Otherwise `multer`'s I/O callback drops `AsyncLocalStorage` and
     the first scoped query throws `TenantContextMissing`.
3. **Tenant scope**:
   - Tenant mutations must verify `const tenantId = requestTenantId(req); if (!tenantId) return res.status(403).json({ error: NOT_SCOPED_TO_ONE_TENANT });`
     so a platform session sending `x-tenant-scope: all` cannot write without a single tenant.
   - Own-tenant-only reads (like `GET /api/admin/upload-reconciliation`) wrap reads in the
     caller's own `ONE` scope so `x-tenant-scope: all` cannot widen them.
   - Never accept `tenantId` from `req.body` or query string for tenant-scoped routes (platform
     operator routes take tenant id from the URL path only, e.g. `/api/admin/tenants/:id/...`).
   - Background/cron/boot code running outside HTTP uses `runInSystemScope(...)` or
     `forEachTenant(...)` (`server/services/tenancy/index.ts`), never unscoped `prisma` calls.
4. **New Prisma models (`server/prisma/schema.prisma`)**:
   - Add non-null `tenantId String` + `@@index([tenantId])` + composite `@@unique([tenantId, ...])`.
   - Register the model in `TENANT_OWNED` and increment `TENANT_OWNED_COUNT` in
     `server/services/tenancy/models.ts` (and add to `BOOK_OWNED` if owned by the shared
     customer-book ancestor).
   - Use the exact schema compound key name in Prisma `where` clauses (`schemaTenancy.test.ts`
     scans server sources for stale keys).
5. **Row-level record / call visibility (`server/services/recordAccess.ts`)**:
   - List / count / aggregate queries over `AudioRecord`: load `viewer = await loadRecordViewer(prisma, req)`
     and spread/AND `recordVisibilityWhere(req.tenantScope!, viewer)` **before** pagination.
   - Single-record read / edit / delete / export: select `{ source: true, departmentId: true, liveCall: { ... } }`
     and refuse (`403` or `404`) when `!canAccessRecord(req.tenantScope!, viewer, record)`.
   - Queries over `LiveCallSession`: apply `callVisibilityWhere(viewer)`.
6. **Router mount & audit trail (`server/server.ts`)**:
   - Attach `auditMutations({ targetType: '...', writeAction?: 'admin' | 'edit' })` on the
     `app.use('/api/...', ...)` mount, **or** write explicit `recordAudit(...)` entries and
     add the mount with rationale to `EXEMPT` in `server/middleware/__tests__/auditMountCoverage.test.ts`.
7. **WebSockets & `/api/v1` machine API**:
   - Browser WebSockets must authenticate via `authenticateToken(getCookieValue(req.headers.cookie, COOKIE_NAME), '<perm>')`
     at upgrade **and** re-check `loadLiveAuthority(userId)` + session timeouts during the socket's
     lifetime (pattern: `server/pabx/liveSession.ts`) so revoked users or role edits drop live connections.
   - External `/api/v1` routes add any new scope to `API_SCOPES` (`server/services/apiKeyRules/scopes.ts`)
     and guard with `requireApiKey('<scope>')` (`server/middleware/apiKeyAuth.ts`).

---

## Step 3 — Client UI Gating (`client/src/`)

Gate every visible surface at the right layer:

| UI Surface | File | Required Pattern |
| --- | --- | --- |
| **Route guard** | `client/src/App.tsx` | `<ProtectedRoute page="<PageKey>">` — **never** `hasPermission` or `altPermission`. |
| **Sidebar navigation** | `client/src/components/AppLayout.tsx` | `{ page: '<PageKey>', key: '/...', ... }` filtered by `hasPage(item.page)` — **never** `hasPermission`. |
| **Screen entry guard** | Page root (e.g. `Admin/index.tsx`) | `hasPage('<PageKey>')` from `useAuth()`. |
| **Admin tab** | `client/src/pages/Admin/tabRegistry.tsx` | `hasPermission('<perm>') && { key: '...', ... }` (stack `hasModule('<mod>') &&` if behind a service pack). |
| **In-page button / form / card / section** | Feature page or component | `const { hasPermission } = useAuth();` — conditionally hide/disable write/privileged controls when `!hasPermission('<perm>')`. |

---

## Step 4 — Verification Gate

Do not claim a feature done until every relevant check passes:

1. **Feature access tests (write both positive & negative cases)**:
   - **Server route test**: `401` when unauthenticated, `403` when authenticated without the
     required permission (and without department/PABX/tenant access where applicable), `200`/`201`
     when holding the permission.
   - **Client test**:
     - New Admin tab → add positive & negative cases in `client/src/pages/Admin/__tests__/tabRegistry.test.tsx`.
     - New gated UI control/page → mount test with `renderWithProviders(<Comp />, { permissions: [] })`
       (control absent) vs `{ permissions: ['<perm>'] }` (control rendered).
2. **Access-control contract tests**:
   - `cd server && npx vitest run config/__tests__/permissions.test.ts config/__tests__/platformPermissions.test.ts services/__tests__/pageAccessUi.test.ts middleware/__tests__/auditMountCoverage.test.ts services/tenancy/__tests__/schemaTenancy.test.ts services/__tests__/userCreationPaths.test.ts`
   - `cd client && npx vitest run src/pages/Admin/__tests__/tabRegistry.test.tsx`
3. **Full repo gates**:
   - `cd server && npx tsc --noEmit && npx eslint .`
   - `cd client && npx tsc -b --noEmit && npm run lint`
   - `node scripts/check-doc-links.mjs --self-test && node scripts/check-doc-links.mjs`
   - `cd server && npx vitest run`
   - `cd client && npx vitest run`

---

## Pitfalls Caught in Practice

- **Orphan Admin tab (2026-10-05)**: adding a tab in `Admin/tabRegistry.tsx` gated by a permission whose `PERMISSION_CATALOG` row does not open `'admin'` locks out roles holding only that permission (`pageAccessUi.test.ts` catches this).
- **Restating an implied page**: adding `pages: ['admin']` on a permission that already `implies` a key opening `'admin'` (like `retention.manage` → `audit.view`) fails `permissions.test.ts`.
- **Leaking platform ceiling**: putting a `platform.*` key into `ALL_PERMISSIONS` grants it to every tenant's built-in Super Admin (`platformPermissions.test.ts` blocks this).
- **Missing `resumingTenantScope()` on `multer`**: upload routes drop the request's `AsyncLocalStorage` scope and throw `TenantContextMissing` on the first Prisma query.
- **Forgetting `departmentId` in single-record `select`**: `canAccessRecord()` fails closed when `record.departmentId` is omitted (`undefined`), locking out valid department-scoped viewers.
- **Frontend-only or backend-only gating**: hiding a button without `requireAuth(...)` leaves the API open to `curl`; guarding the API without hiding the button/tab leaves users clicking into `403` errors.
- **Unmapped router audit**: mounting a new `app.use('/api/...', router)` in `server/server.ts` without `auditMutations(...)` or an explicit `EXEMPT` reason fails `auditMountCoverage.test.ts`.
- **Stale live WebSocket authority**: authenticating a socket only at HTTP upgrade leaves deactivated users or demoted roles connected forever unless `loadLiveAuthority()` is re-checked.
- **Role-name checks**: never branch on `user.roleName === 'Super Admin'` — always check permissions (`hasPermission` / `requireAuth`) or `pages` (`hasPage`).
