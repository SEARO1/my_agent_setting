---
name: dsh-internals
description: Map of DSH (DeepSeek Harness) internals — cordis composition architecture, package layout, AGENTS.md instruction system, session log format, and MCP/skills/memory mechanisms. Use when researching how DSH works, changing DSH config, or finding where a mechanism is implemented.
whenToUse: The user asks about DSH internals, wants to patch cordis.yml, needs to locate DSH source code, or is researching DSH memory/RAG/MCP/skills mechanisms.
---

# DSH Internals (DeepSeek Harness Internal Mechanism Map)

## Quick reference
- **Source code**: `~/.dsh/profiles/node_modules/@deepseek-ai/*` (every package has a README.md explaining its mechanisms)
- **User settings**: `~/.dsh/settings.yaml` (model/provider, hot-reloaded)
- **Profile patch**: `~/.dsh/profiles/web/cordis.patch.yml` (edit config here; **a patch replaces the whole row config, it does not merge**)
- **Credentials**: `~/.dsh/.credentials.yaml` (`OPENCODE_GO_API_KEY`)
- **Skills**: `~/.dsh/skills/<name>/SKILL.md` (auto-discovered by the watcher)
- **Sessions**: `~/.dsh/sessions/<workspace-hash>/<session-id>/session.jsonl.zstd`

## Key mechanisms
1. **AGENTS.md instruction chain**: `~/.dsh/AGENTS.md` global + project AGENTS.md/CLAUDE.md + AGENTS.local.md overlay. maxBytes 65536. No watcher; touch-driven.
2. **Skills**: frontmatter name (kebab-case) + description (required). The model triggers them by description.
3. **MCP**: `@deepseek-ai/dsh-mcp-client`, stdio/streamable-http, tool names `mcp__<server>__<tool>`. Add an entry in cordis.patch.yml; HMR reconnects automatically.
4. **Session FTS**: `dsh-session-query-sqlite`; base config is `openAt: never` (off). Patch it to enable.
5. **Web search**: `dsh-web-search-deepseek` uses DEEPSEEK_API_KEY — **the user does not have this key, don't use it**; use the web-research-fallback skill.
6. **Session log format**: JSONL + concatenated zstd frames; Node's `node:zlib` has `zstdDecompressSync`. Record types: user/message, assistant/message, tool/call, session/title... (see knowledge/research/session-log-format.md for details)

## Common operations
- Research a mechanism: read the corresponding package README (e.g. `dsh-agent-instructions/README.md`)
- Change settings: edit `cordis.patch.yml`, follow the YAML array format, where `id` identifies the row
- Inspect a session: write a node script and decompress with `zstdDecompressSync`
