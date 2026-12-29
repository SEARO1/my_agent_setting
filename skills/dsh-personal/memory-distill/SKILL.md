---
name: memory-distill
description: Distill old DSH sessions (JSONL+zstd transcripts under ~/.dsh/sessions) into structured summaries and write them to knowledge/memory/ as long-term memory. Use when the user asks me to remember something from earlier conversations, review past conversations, or organize session knowledge.
whenToUse: The user asks to remember old session content, wants periodic knowledge cleanup, or asks what was discussed before.
---

# Memory Distill (Session Distillation)

Distill old conversations into the knowledge base — the DSH version of OpenClaw's "dreaming sweep" concept.

## Steps

1. **Generate digests** (the script does this automatically):
   ```powershell
   node "$HOME/Desktop/knowledge/scripts/distill-sessions.mjs"
   ```
   Output goes to `knowledge/memory/digests/`, one .md per session: title, date, user questions, reply excerpts, and tools used.

2. **Read the digests**: use glob/grep on `knowledge/memory/digests/*.md` and pick valuable sessions (those with substantive knowledge, decisions, or research findings).

3. **Write distilled notes**: turn valuable content into topical notes in `knowledge/memory/` (for example `2026-08-16-dsh-rag-build.md`):
   - Write for your "future self": self-contained, with conclusions and file paths
   - Follow the knowledge/ conventions (frontmatter tags/updated)
   - Don't copy whole transcript chunks; condense into "what I learned / what I did / next steps"

4. **Update the index**: add a line to `knowledge/memory/index.md`; update the structure table in `knowledge/README.md` if needed.

5. **Clean up**: digests are intermediate artifacts — keep them after distilling (they're tiny) or move them to `knowledge/memory/_trash/`.

## Principles
- Raw transcripts are not knowledge; distillation is.
- Every note must be readable on its own (makes sense without prior context).
- Prioritize decisions, preferences, and research findings; skip play-by-play logs.
