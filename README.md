# my_agent_setting — Minimal DSH & Antigravity Mirror

This repo mirrors cheun's shared custom settings, skills, and external tool inventory for the **DSH desktop app** and **Antigravity (`agy`)** — for machine migration, restore, and backup.

**2026-10-16 cleanup**: the old npm `npx @deepseek-ai/dsh web` web profile config is no longer mirrored. Only daily-use skills, MCP servers, global instructions, the DSH desktop profile config, and the cross-repo external tool inventory (added 2026-12-22) are kept.
Everything removed lives locally in `_trash/cleanup-2026-10-16/` (nothing was truly deleted); previously tracked items can still be recovered from git history. Last commit before the cleanup: `043d1cc`.

## Contents

| Path | Purpose | Restores to |
|---|---|---|
| `AGENTS.md` | User-global instructions (auto-loaded at the start of every DSH session) | `~/.dsh/AGENTS.md` |
| `skills/` | Shared skills, grouped into category folders (`aws`, `claude-tooling`, `code-workflow`, `diagrams-ui`, `dsh-personal`, `n8n`, `planning-ideation`, `security-re`, `skill-mcp-authoring`, `stt-rules`, `supabase-legacy`, `writing-learning`; 132 skill dirs total) | Flatten to `~/.dsh/skills/<skill>/` (DSH scans only flat skill roots; copy core skills to `~/.gemini/config/skills/` and `~/.agents/skills/` as needed) |
| `mcp/agent-cross-session-mcp/` | Cross-session MCP server source | `~/.dsh/repos/agent_cross-session_mcp/` |
| `profiles/desktop/cordis.patch.yml` | **DSH desktop profile patch** — DeepSeek Search/Fetch API (default), Exa (fallback), AWS MCP, cross-session MCP, codebase-memory-mcp (`cbm`), subagent model list, UI / permission settings | `~/.dsh/profiles/desktop/cordis.patch.yml` |
| `profiles/desktop/package.json` | **DSH desktop profile plugin list** (pinned versions to reinstall on a new machine) | `~/.dsh/profiles/desktop/package.json` |
| `tools/` | Cross-repo external tool inventory (`manifest.yaml` + `README.md`: `ARTEX`, `ansede-static`, `codebase-memory-mcp`, `rea-agents`, `OpenViking`, etc.) plus the Antigravity multi-harness restore guide | See [`tools/README.md`](tools/README.md) |
| `harness/STT_Sum_Tag_Trend/` | Mirror of the `STT_Sum_Tag_Trend` repo harness: `AGENTS.md`, `agy.md`, `dsh.md`, `t3.md` router files and `.agents/skills/` (11 repo-local skills) | `<STT_Sum_Tag_Trend repo root>` + `<repo>/.agents/skills/` |

### Plugins currently installed in the desktop profile

`dsh-drop-caret`, `@wxg-prc-cpg/browser-skill-dsh-plugin`, `@openviking/dsh-memory-plugin` (memory),
`@deepseek-ai/dsh-web-search-exa` (Exa, fallback), `@tt-a1i/archify-dsh`, plus the experimental bundles in `package.json`'s `dsh.profile.bundles` (`auto-review`, `plugin-market`, `ralph`, `session-search`, `tool-worktree`, etc.).

## New machine restore steps

### A. DSH Desktop

1. Install the DSH desktop app and launch it once so it creates `%USERPROFILE%\.dsh\`.
2. Skills: flatten category folders into `%USERPROFILE%\.dsh\skills\` (DSH discovers only `skills/<name>/SKILL.md`, not nested category folders):
   ```powershell
   Get-ChildItem skills -Directory | ForEach-Object { Get-ChildItem $_.FullName -Directory } |
     ForEach-Object { Copy-Item -Recurse -Force $_.FullName "$env:USERPROFILE\.dsh\skills\$($_.Name)" }
   ```
3. Global instructions: `copy /Y AGENTS.md %USERPROFILE%\.dsh\AGENTS.md`
4. Desktop profile config:
   ```
   copy /Y profiles\desktop\cordis.patch.yml %USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml
   copy /Y profiles\desktop\package.json    %USERPROFILE%\.dsh\profiles\desktop\package.json
   ```
5. Cross-session MCP server: `xcopy /E /I /Y mcp\agent-cross-session-mcp %USERPROFILE%\.dsh\repos\agent_cross-session_mcp`
   (the `mcp-cross-session` row in `cordis.patch.yml` points to this path; update it if you move the folder elsewhere)
6. Reinstall plugins — **the desktop profile cannot be modified via CLI** (`dsh --profile desktop` is rejected: `profile desktop is managed exclusively by the Electron application`).
   Open the desktop app → Plugin Market and install each plugin listed in `package.json`, or run `pnpm install` directly in `%USERPROFILE%\.dsh\profiles\desktop`.
7. **Restart the app** (the composition is built at startup; changes only take effect after a restart).

### B. Antigravity (`agy`)

1. Copy core workflow skills to `%USERPROFILE%\.gemini\config\skills\` (`brainstorming`, `caveman`, `codebase-structure`, `coding-flow`, `tla-code-review`, `using-superpowers`, `verification-before-completion`, `writing-plans`).
2. Copy cross-harness skills to `%USERPROFILE%\.agents\skills\` (`reverse-engineer-anything`).
3. Full PowerShell commands and the repo `AGENTS.md` → `agy.md` / `dsh.md` router pattern are in [`tools/README.md`](tools/README.md).

### C. External tools and credentials (not in this repo)

For exact versions and install commands, see [`tools/manifest.yaml`](tools/manifest.yaml) and [`tools/README.md`](tools/README.md):
- **DeepSeek Search / Fetch API**: put `DEEPSEEK_API_KEY` in `~/.dsh/.credentials.yaml` (default `web` provider); the Exa fallback uses `EXA_API_KEY` in `~/.dsh/.env`
- **codebase-memory-mcp (`cbm`)**: `~/.dsh/repos/codebase-memory-mcp/bin/codebase-memory-mcp.exe` + `~/.cbm/{cache,runtime}`
- **REA (`rea-agents@6.7.0`)**: `npx -y rea-agents@6.7.0 setup --client <antigravity|dsh> --dry-run --json`
- **AWS MCP**: `~/.local/bin/mcp-proxy-for-aws.exe` + `~/.aws` credentials
- **OpenViking memory**: OV server (port 1933) + `~/.openviking/ov.conf`
- **Security / SAST**: `ARTEX` (`BaaRai/ARTEX` @ `9c5069c`), `ansede-static==6.4.0` (`Psyche` pre-commit gate)

## Verification

- DSH sidebar shows the skills list; a new session has `mcp__crosssession__*`, `mcp__openviking__*`, `mcp__aws__*`, `mcp__cbm__*` tools
- `web_search` works (default provider = `deepseek-search-api`)
- Antigravity `<skills>` auto-loads `~/.gemini/config/skills/` and `~/.agents/skills/`

## Notes

- **Never** commit real API keys (`.credentials.yaml` / `.env` are gitignored)
- After updating a skill, editing `AGENTS.md`, or adding/removing/upgrading a plugin or tool → sync back to this repo (AGENTS.md rule 8)
