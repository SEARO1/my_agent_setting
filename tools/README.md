# External Tools & Harness Setup

Machine-readable manifest: [`manifest.yaml`](manifest.yaml).

This folder documents the external CLI tools, MCP servers, and multi-harness setups used
across our active repositories (`STT_Sum_Tag_Trend`, `Psyche`, `thruv-mirror`, etc.) so a
fresh machine can reproduce the full workflow without storing binaries or secrets in Git.

## External Tools

| Tool | Version / Ref | Used In | Install / Setup |
| --- | --- | --- | --- |
| **ARTEX** | [`BaaRai/ARTEX`](https://github.com/BaaRai/ARTEX) @ `9c5069c` | `STT_Sum_Tag_Trend`, `Psyche` | `git clone https://github.com/BaaRai/ARTEX.git` and follow `INSTALL.md` (Docker stack). Keeps its own 17 offensive skills in `ARTEX/skills/`. |
| **ansede-static** | `6.4.0` | `Psyche` | `pip install ansede-static==6.4.0` — offline SAST scanner invoked by `Psyche/scripts/precommit_check.py` against `.ansede-baseline.json`. |
| **codebase-memory-mcp** (`cbm`) | `v0.12.1` | Global (DSH MCP) | Place binary at `~/.dsh/repos/codebase-memory-mcp/bin/codebase-memory-mcp.exe` and create `~/.cbm/{cache,runtime}` (`CBM_CACHE_DIR` / `CBM_RUNTIME_DIR`). Configured in `../profiles/desktop/cordis.patch.yml`. |
| **REA (`rea-agents`)** | `6.7.0` | Global (Antigravity / DSH) | `npx -y rea-agents@6.7.0 doctor --client <antigravity\|dsh> --json` then `setup --dry-run --json` / `--yes`. Paired with `../skills/reverse-engineer-anything/`. |
| **agent-cross-session-mcp** | In-repo | Global (DSH MCP) | Copy `../mcp/agent-cross-session-mcp` to `~/.dsh/repos/agent_cross-session_mcp`. Paired with `../skills/cross-session/`. |
| **mcp-proxy-for-aws** | Local binary | Global (DSH MCP) | Install `~/.local/bin/mcp-proxy-for-aws.exe` + configure `~/.aws` credentials (read-only mount in `cordis.patch.yml`). |
| **OpenViking** | plugin `0.5.28` | Global (DSH memory) | Local server on port `1933` (`~/.openviking/ov.conf`, `~/.openviking/start-ov.bat`). |
| **TLA+ (`tla2tools.jar`)** | Optional | `STT_Sum_Tag_Trend` | Optional JDK + `tla2tools.jar` on `PATH` or `TLA2TOOLS_JAR` for Path A of `skills/tla-code-review/`; Path B works without Java. |

## Multi-Harness Setup (DSH + Antigravity)

### 1. Antigravity (`agy`) global skill restore

`skills/` is grouped into category folders; skill directories live one level down
(`skills/<category>/<skill>/SKILL.md`). Copy core workflow skills into
`%USERPROFILE%\.gemini\config\skills\` and cross-harness skills into `%USERPROFILE%\.agents\skills\`
(flattening the category folder):

```powershell
$core = @(
  'brainstorming', 'caveman', 'codebase-structure', 'coding-flow',
  'tla-code-review', 'using-superpowers', 'verification-before-completion', 'writing-plans'
)
foreach ($s in $core) {
  $src = Get-ChildItem skills -Directory | ForEach-Object { Join-Path $_.FullName $s } |
    Where-Object { Test-Path $_ } | Select-Object -First 1
  Copy-Item -Recurse -Force $src "$env:USERPROFILE\.gemini\config\skills\$s"
}
$rev = (Get-ChildItem skills -Directory | ForEach-Object { Join-Path $_.FullName 'reverse-engineer-anything' } |
  Where-Object { Test-Path $_ } | Select-Object -First 1)
Copy-Item -Recurse -Force $rev "$env:USERPROFILE\.agents\skills\reverse-engineer-anything"
```

### 2. Per-repository harness router pattern

Repositories shared between **T3 Code (`t3`)**, **Antigravity (`agy`)**, and **DeepSeek Harness (`dsh`)**
use a four-file router at the repo root:

- `AGENTS.md` — shared always-loaded rules (architecture, invariants, verification, hard limits) plus a top-of-file router pointing each harness to its own file.
- `t3.md` — T3 Code 3-agent routing (`[NEON]` / `[DS-FLASH]` / `[HELIUM]`), provider/model/effort bindings, dispatch template, and escalation rule.
- `agy.md` — Antigravity-specific subagent dispatch (`invoke_subagent`), model bindings, sandbox rules, and `.agents/skills/` autoload list.
- `dsh.md` — DSH-specific `subagent` dispatch, `~/.dsh/skills/` autoload list, and profile guardrails.
- `.agents/skills/` — repo-local skill package (`access-control`, `service-pack`, `coding-flow`, `semgrep-prepush-gate`, etc.) and repo-tailored workflow overrides.

The current `STT_Sum_Tag_Trend` harness is mirrored at
[`../harness/STT_Sum_Tag_Trend/`](../harness/STT_Sum_Tag_Trend/) (router files + `.agents/skills/`).
Restore by copying those files back to the repository root / `.agents/skills/`.
