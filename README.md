# my_agent_setting — DSH & Antigravity 精簡鏡像

呢個 repo 鏡像 cheun 部機 **DSH desktop app** 同 **Antigravity (`agy`)** 共用嘅客製化設定、skills 同外部工具清單，用嚟換機 / 還原 / 備份。

**2026-10-16 大清潔**：唔再 mirror 舊 npm `npx @deepseek-ai/dsh web` web profile 設定，只保留日常用緊嘅 skills、MCP server、全域指令、DSH desktop profile 設定，以及跨 repo 外部工具清單（2026-12-22 補齊）。
清走嘅嘢全部喺本機 `_trash/cleanup-2026-10-16/`（冇真刪）；已 track 過嘅仲可以喺 git history 拎返，大清潔前最後 commit：`043d1cc`。

## 內容

| 路徑 | 用途 | 還原去邊 |
|---|---|---|
| `AGENTS.md` | 用戶全域指令（每個 DSH session 開頭自動載入） | `~/.dsh/AGENTS.md` |
| `skills/` | 共用 skills（129 個目錄；含 `feature-workflow`、`tla-code-review`、`codebase-structure`、`caveman`、`reverse-engineer-anything` 等） | `~/.dsh/skills/`（及按需抄核心 skills 去 `~/.gemini/config/skills/`、`~/.agents/skills/`） |
| `mcp/agent-cross-session-mcp/` | cross-session MCP server 源碼 | `~/.dsh/repos/agent_cross-session_mcp/` |
| `profiles/desktop/cordis.patch.yml` | **DSH desktop profile patch** — DeepSeek Search/Fetch API（預設）、Exa（後備）、AWS MCP、cross-session MCP、codebase-memory-mcp (`cbm`)、subagent model 清單、UI / permission 設定 | `~/.dsh/profiles/desktop/cordis.patch.yml` |
| `profiles/desktop/package.json` | **DSH desktop profile plugin 清單**（版本 pin，換機要裝返嘅嘢） | `~/.dsh/profiles/desktop/package.json` |
| `tools/` | 跨 repo 外部工具清單（`manifest.yaml` + `README.md`：`ARTEX`、`ansede-static`、`codebase-memory-mcp`、`rea-agents`、`OpenViking` 等）同 Antigravity multi-harness 還原指引 | 參考 [`tools/README.md`](tools/README.md) |

### Desktop profile 而家裝咗嘅 plugin

`dsh-drop-caret`、`@wxg-prc-cpg/browser-skill-dsh-plugin`、`@openviking/dsh-memory-plugin`（記憶）、
`@deepseek-ai/dsh-web-search-exa`（Exa，後備）、`@tt-a1i/archify-dsh`，加上 `package.json` `dsh.profile.bundles` 內嘅實驗性 bundle（`auto-review`、`plugin-market`、`ralph`、`session-search`、`tool-worktree` 等）。

## 換機還原步驟

### A. DSH Desktop

1. 裝 DSH desktop app，開一次，等佢生成 `%USERPROFILE%\.dsh\`
2. Skills：`xcopy /E /I /Y skills %USERPROFILE%\.dsh\skills`
3. 全域指令：`copy /Y AGENTS.md %USERPROFILE%\.dsh\AGENTS.md`
4. Desktop profile 設定：
   ```
   copy /Y profiles\desktop\cordis.patch.yml %USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml
   copy /Y profiles\desktop\package.json    %USERPROFILE%\.dsh\profiles\desktop\package.json
   ```
5. Cross-session MCP server：`xcopy /E /I /Y mcp\agent-cross-session-mcp %USERPROFILE%\.dsh\repos\agent_cross-session_mcp`
   （`cordis.patch.yml` 個 `mcp-cross-session` row 就係指呢個 path，搬去第二度要改 path）
6. 裝返 plugin — **desktop profile 唔可以用 CLI 改**（`dsh --profile desktop` 會被拒：`profile desktop is managed exclusively by the Electron application`）。
   開 desktop app → Plugin Market 逐個裝返 `package.json` 列嘅 plugin，或者喺 `%USERPROFILE%\.dsh\profiles\desktop` 直接 `pnpm install`。
7. **重啟 app**（composition 係啟動期建立，唔重啟唔生效）。

### B. Antigravity (`agy`)

1. 核心 workflow skills 抄去 `%USERPROFILE%\.gemini\config\skills\`（`brainstorming`、`caveman`、`codebase-structure`、`feature-workflow`、`tla-code-review`、`using-superpowers`、`verification-before-completion`、`writing-plans`）。
2. Cross-harness skills 抄去 `%USERPROFILE%\.agents\skills\`（`reverse-engineer-anything`）。
3. 完整 PowerShell 指令同 repo `AGENTS.md` → `agy.md` / `dsh.md` router 模式見 [`tools/README.md`](tools/README.md)。

### C. 外部工具同憑證（唔喺呢個 repo）

詳細版本同安裝指令見 [`tools/manifest.yaml`](tools/manifest.yaml) 同 [`tools/README.md`](tools/README.md)：
- **DeepSeek Search / Fetch API**：`DEEPSEEK_API_KEY` 放 `~/.dsh/.credentials.yaml`（預設 `web` provider）；Exa 後備用 `EXA_API_KEY` 放 `~/.dsh/.env`
- **codebase-memory-mcp (`cbm`)**：`~/.dsh/repos/codebase-memory-mcp/bin/codebase-memory-mcp.exe` + `~/.cbm/{cache,runtime}`
- **REA (`rea-agents@6.7.0`)**：`npx -y rea-agents@6.7.0 setup --client <antigravity|dsh> --dry-run --json`
- **AWS MCP**：`~/.local/bin/mcp-proxy-for-aws.exe` + `~/.aws` credentials
- **OpenViking 記憶**：OV server（port 1933）+ `~/.openviking/ov.conf`
- **Security / SAST**：`ARTEX`（`BaaRai/ARTEX` @ `9c5069c`）、`ansede-static==6.4.0`（`Psyche` pre-commit gate）

## 驗證

- DSH 側邊欄見到 skills 清單，新 session 有 `mcp__crosssession__*`、`mcp__openviking__*`、`mcp__aws__*`、`mcp__cbm__*` tools
- `web_search` 用得（預設 provider = `deepseek-search-api`）
- Antigravity `<skills>` 自動載入 `~/.gemini/config/skills/` 同 `~/.agents/skills/`

## 注意

- **唔好** commit 真 API key（`.credentials.yaml` / `.env` 已 gitignore）
- 更新咗 skill、改咗 `AGENTS.md`、加減／升級咗 plugin 或工具 → 順手 sync 返落呢個 repo（AGENTS.md 規則 8）
