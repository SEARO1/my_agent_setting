---
name: semgrep-prepush-gate
description: >-
  Pre-push Semgrep Code and Supply Chain gate run right after coding-flow Step 4
  integration (and before committing or pushing) to keep Semgrep CI findings near
  zero before code reaches GitHub. Catches mutable GitHub Action tags, non-root
  Docker omissions, unsafe-formatstring and console-log-express logging, TLS/WS
  misconfigurations, weak crypto/GCM tag length, SQL/redirect/XSS/RegExp sinks,
  and npm Supply Chain CVEs with a fast triage gate so pure docs diffs skip cleanly.
---

# Semgrep Pre-Push Gate

Post-`coding-flow` security and supply-chain check run **after Step 4 integration
and before closing the loop / committing**, so new Semgrep Code and Supply Chain
findings are caught and fixed locally *before* `git push` triggers Semgrep CI.

Pairs directly with `.agents/skills/tla-code-review/SKILL.md` at the end of
`.agents/skills/coding-flow/SKILL.md` Step 4:
`Step 4 integration → tla-code-review (if stateful) → semgrep-prepush-gate → close loop`.

Repo bindings live in `AGENTS.md` plus the active harness file (`t3.md`, `agy.md`,
`dsh.md`). Never invent scan results or claim Semgrep CLI ran when it did not.

---

## Step 0 — Fast Triage (Mandatory)

Inspect the integrated diff (`git diff --name-only <base>...HEAD` plus working
tree changes) and trigger ONLY the tracks that match:

| Track | Triggers when diff touches | Action |
| --- | --- | --- |
| **SKIP** | Only `docs/**`, `*.md`, CSS/layout, or LLM prompt copy | Record `Semgrep gate: skipped (docs/UI-copy only)` and stop. |
| **Track A — Supply Chain** | Root/server/client `package.json`, `package-lock.json`, `Dockerfile*` | Run Step 1A (`npm audit`, banned packages, Prisma lockstep). |
| **Track B — CI/CD & Docker** | `.github/workflows/**`, `*Dockerfile*`, `docker/**` | Run Step 1B (SHA pinning, Pattern 7 parity, non-root `USER`, LF entrypoints). |
| **Track C — Code Rules** | `server/**/*.ts`, `client/src/**/*.{ts,tsx}`, `scripts/**` | Run Step 1C (exact Semgrep Code rule families from this repo). |

---

## Step 1 — Targeted Pre-Push Checks

### Track A — Supply Chain (`package*.json`, `Dockerfile*`)

1. **Run `npm audit` in every touched workspace** (`.`, `server/`, `client/`):
   - **Hard gate:** **0 Critical, 0 High** (`npm audit --audit-level=high` exits 0).
   - **Target:** **0 / 0 / 0** (`npm audit` exits 0 across root, server, and client).
   - If a transitive CLI dependency blocks `npm audit fix` (e.g. Prisma 7 CLI exact pins where a major bump is a breaking ORM rewrite), prefer targeted minor `"overrides"` in `package.json` + `npx prisma validate && npx prisma generate` before taking a breaking major jump.
2. **Block banned / permanently vulnerable packages:**
   - Never add or re-introduce `xlsx` (SheetJS CE on npm has permanent High CVEs with no npm fix) — use `client/src/utils/xlsx.ts` (`read-excel-file/universal-single-thread`) for browser `.xlsx` reads and `server/utils/xlsx/` on the server.
   - Keep `server` `undici` on a patched `6.x` release (`>=6.29.2`) unless intentionally migrating callers.
3. **Prisma CLI version lockstep:**
   - If `prisma` / `@prisma/client` / `@prisma/adapter-pg` changes in `server/package.json`, keep all three pinned exact and verify `Dockerfile` and `Dockerfile.all-in-one` (`prisma@<ver>`) match `server/package-lock.json` verbatim.

### Track B — CI/CD & Containers (`.github/workflows/**`, `*Dockerfile*`, `docker/**`)

1. **Pin every GitHub Actions `uses:` to a full 40-char commit SHA** (`github-actions-mutable-action-tag`):
   - Format: `uses: owner/repo@<40-hex-sha> # vX`. Zero mutable `@vX` or `@main` tags.
   - Resolve upstream tag SHAs with `git ls-remote --tags https://github.com/<owner>/<repo>.git refs/tags/<tag> refs/tags/<tag>^{}` (prefer the dereferenced `^{}` commit SHA when present).
2. **Deploy workflow parity (`AGENTS.md` Pattern 7):**
   - Any new or changed env var/secret MUST appear in all three places (`envs:`, `ENVEOF` heredoc, `env:` mapping) of **both** `.github/workflows/deploy.yml` and `.github/workflows/deploy-azure.yml`, plus `server/.env.example` and `docs/reference/environment-variables.md`.
3. **Container hardening (`missing-user`, `missing-user-entrypoint`, `node-brotli-usage`):**
   - Runtime Dockerfiles MUST specify a non-root `USER` (e.g. `USER node` in `Dockerfile`, `USER siprec` in `docker/siprec/Dockerfile`). Exception: `Dockerfile.all-in-one`, whose entrypoint must initialize `/data` as root before dropping privileges to `postgres`/`node`.
   - Keep `/app` root-owned read-only (no `chown -R node:node /app`), set `ENV npm_config_cache=/tmp/.npm` where `npx` runs at startup, keep container PID/config/log scratch paths under `/tmp`, pin exact patched `NODE_VERSION` (`22.23.4+`), and ensure shell entrypoints have LF line endings (no CRLF).

### Track C — Semgrep Code Rules (`server/`, `client/`, `scripts/`)

Audit every added/modified line in the diff against the exact Semgrep rule families observed in this repo:

| Semgrep Rule Family | Anti-Pattern (triggers alert) | Required Repo Pattern |
| --- | --- | --- |
| `unsafe-formatstring` | `console.error(\`Failed ${id}:\`, err)` or `'Err ' + x` as arg 1 with 2+ args | Static string literal as arg 1, dynamic values in trailing args: `console.error('Failed:', { id }, err)` or `console.error('Failed (%s):', sanitizeLogValue(id), err)`. |
| `console-log-express` | Logging `req.params`/`req.body`/`req.query` or external strings raw | Neutralize via `sanitizeLogValue()` (`server/utils/safeLog.ts`) + static literal arg 1. Never use control-char regex literals (ESLint `no-control-regex`). |
| `bypass-tls-verification` | Hardcoded `rejectUnauthorized: false` or `NODE_TLS_REJECT_UNAUTHORIZED=0` (in prod OR test files) | Verify TLS certs by default (`rejectUnauthorized: true`) + pass SNI `servername` when dialing a DNS-pinned IP (`isIP(rawHost) === 0 ? rawHost : undefined`). Gate self-signed certs behind an opt-in env flag (`buildPostgresSslOption` pattern); in tests assert `.rejectUnauthorized` with `.toBe(false)` rather than a `{ rejectUnauthorized: false }` literal. |
| `detect-insecure-websocket` | Literal `'ws://'` / `` `ws://${...}` `` in production code | Parse with `new URL()`, reject non-loopback `http:`/`ws:`, and mutate `parsed.protocol = 'ws:'` only for verified loopback hosts (`isLoopbackHost` in `server/utils/deepgramStream.ts`). |
| `gcm-no-tag-length` | `createCipheriv`/`createDecipheriv('aes-256-gcm', key, iv)` without tag length | Always pass `{ authTagLength: 16 }` (`TAG_BYTES`) to both cipher and decipher. |
| `crypto-weak-algorithm` | `createHash('sha1')` or `createHash('md5')` | Use `createHash('sha256')` (even for deterministic non-security IDs like SIP tags/boundaries). |
| `pg-express` / `mysql-express` / `mssql-sqli` | Interpolated SQL strings or silent `.catch()` on `READ ONLY` | Parameterize values (`$1`/`?`), or compose from DB introspection + `quoteIdentifier()`. Fail closed on `START TRANSACTION READ ONLY`. Gate any legacy raw-SQL surface behind an opt-in env flag (`default: false`) and apply rate limiting equally. |
| `tainted-redirect-express` / `open-redirect` | `res.redirect(req.query.next)` | Restrict redirects to allowlisted origins (`resolveRedirectTarget`), verified self-stream paths (`isSelfServedStreamUrl`), or server-generated Azure SAS HTTPS URLs. |
| `direct-response-write` | `res.write(rawInput)` or `res.send(rawInput)` without safe headers | Set explicit `Content-Type: text/event-stream` + `JSON.stringify(...)` for SSE, or `Content-Disposition: attachment` + non-HTML MIME for downloads. |
| `detect-non-literal-regexp` | `new RegExp(userInput)` | Use static regexes, or pass dynamic strings through `escapeRegExp` / `escapeForRegex`, or restrict to validated integer/enum unions. |
| `detected-generic-secret` / `hardcoded-jwt-secret` / `hardcoded-hmac-key` | High-entropy secret literals in source or tests | Read runtime secrets from env/config; in unit tests prefer short obviously-synthetic values or generated buffers (`Buffer.alloc(32, 1).toString('base64')`) to avoid false-positive secret alerts. |
| `.semgrepignore` hygiene | Checking in vendored dev tooling under scanned dirs | Non-runtime developer scripts / archives live under `.agents/` or `_trash/` (excluded in `.semgrepignore`). |

---

## Step 2 — Run Automated Local Check (Path A / Path B)

First check whether `semgrep` is installed locally:
```powershell
Get-Command semgrep -ErrorAction SilentlyContinue
```

### Path A — `semgrep` CLI installed locally
Run Semgrep on the changed files only (respecting `.semgrepignore`):
```bash
semgrep scan --config auto <changed-files>
```
Inspect every finding and fix all real/hardenable issues before proceeding.

### Path B — `semgrep` CLI not installed locally
Record explicitly: `Semgrep CLI: not run (semgrep unavailable locally)`.
Run this deterministic diff check from repo root over the files changed in the
branch/working tree (replace `main` with your base ref if different):

```bash
node -e '
const { execSync } = require("child_process");
const fs = require("fs");
const changed = [...new Set(
  execSync("git diff --name-only HEAD; git diff --name-only --cached; git ls-files --others --exclude-standard", { encoding: "utf8" })
    .split(/\r?\n/).filter(Boolean)
)].filter(f => fs.existsSync(f) && !f.startsWith(".agents/") && !f.startsWith("_trash/"));

const issues = [];
for (const f of changed) {
  const txt = fs.readFileSync(f, "utf8");
  const lines = txt.split(/\r?\n/);
  if (/^\.github\/workflows\/.*\.ya?ml$/.test(f)) {
    lines.forEach((l, i) => {
      if (/^\s*-?\s*uses:/.test(l) && !/@[0-9a-f]{40}(\s+#.*)?$/.test(l.trim()))
        issues.push(`${f}:${i+1} [mutable-action-tag] ${l.trim()}`);
    });
  }
  if (/(^|\/)Dockerfile$/.test(f)) {
    if (!/^\s*USER\s+(?!root\b)\S+/m.test(txt))
      issues.push(`${f}:1 [missing-user] no non-root USER directive`);
  }
  if (/\.(ts|tsx|js|mjs|cjs)$/.test(f)) {
    const isTest = /__tests__|\.test\./.test(f);
    lines.forEach((l, i) => {
      if (/rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["\x27]?0/.test(l))
        issues.push(`${f}:${i+1} [bypass-tls-verification] ${l.trim()}`);
      if (!isTest && /createHash\(\s*["\x27](sha1|md5)["\x27]\s*\)/.test(l))
        issues.push(`${f}:${i+1} [crypto-weak-algorithm] ${l.trim()}`);
      if (!isTest && /create(Cipher|Decipher)iv\(\s*["\x27]aes-\d+-gcm["\x27]/.test(l) && !/authTagLength/.test(l))
        issues.push(`${f}:${i+1} [gcm-no-tag-length] ${l.trim()}`);
      if (!isTest && /["\x27`]ws:\/\//.test(l))
        issues.push(`${f}:${i+1} [detect-insecure-websocket] ${l.trim()}`);
      if (!isTest && /console\.(log|warn|error|info|debug)\(\s*`[^`]*\$\{[^}]+\}[^`]*`\s*,/.test(l))
        issues.push(`${f}:${i+1} [unsafe-formatstring] ${l.trim()}`);
    });
  }
}
console.log(`Checked ${changed.length} changed file(s); findings: ${issues.length}`);
for (const x of issues) console.log("  -", x);
if (issues.length) process.exit(1);
'
```
Also run `npm audit` in every workspace (`.`, `server/`, `client/`) whose `package*.json` changed, and review any SQL, redirect, `res.write`/`res.send`, `new RegExp`, or `console-log-express` sinks in the diff against Track C.

---

## Step 3 — Disposition, Fix & Record

1. **Fix confirmed issues** before committing; add or update a Vitest test for every security behavior change.
2. **Verify false positives** against exact `file:line` — never silence a real bug with `nosemgrep`.
3. **Re-run the real gates** after any fix (`make check`, `cd server && npx vitest run`, `cd client && npx vitest run` as applicable).
4. **Record the outcome** in `docs/progress/<date>-<slug>.md` (or final reply for standalone edits):
   - `Semgrep pre-push gate: PASS (<tracks>) | FINDINGS fixed (<N>) | skipped (<reason>)`
   - Tool status: exact Semgrep CLI summary OR `Semgrep CLI: not run (semgrep unavailable locally)` + deterministic diff-check counts + exact `npm audit` counts (if Track A ran).

---

## Red Flags

- Pushing a new workflow step with `uses: actions/checkout@v4` instead of a 40-char SHA.
- Adding `console.error(\`Failed for ${id}:\`, err)` instead of static arg 1 + `sanitizeLogValue`.
- Writing `ssl: { rejectUnauthorized: false }` even inside a unit test.
- Adding a new dependency without checking `npm audit` in that workspace.
- Claiming "Semgrep clean" when neither Semgrep CLI nor the Track A–C diff check was executed.
