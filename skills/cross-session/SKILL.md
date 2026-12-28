---
name: cross-session
description: Use the mcp__crosssession__* tools to see what other DSH sessions are doing, or to tell them what you are doing. Use when the user mentions "another session", "another window" or "the other side", when work could collide with another session (same repo, long task, same files), or when you need to know whether someone is already handling the same thing.
---

# Cross-session awareness (DSH)

`mcp__crosssession__*` is an MCP server that reads DSH session logs read-only (source: this repo),
so one session can see what the other sessions are doing.

## Which tool when

| Situation | Tool |
|---|---|
| Before starting work that edits a repo or runs long | `peers` — check whether another session is working in the same workspace |
| The user says "the other side / another session is doing it" | find it with `peers`, then `session_detail` for what it did |
| About to edit a repo another session might be touching | `overlaps` — which files both sessions touched, whether git collided |
| You need to claim a repo / make a long change | one-line `announce` (one or two sentences, in the conversation's language; notes auto-expire after 24h by default, pass `ttl_minutes` for longer) |
| Want to know whether someone left you a note | `board` |
| Not sure which session you are | `whoami` |

## Rules
- **Do not call on every turn** — before starting work, at a handover, or when the user asks.
- The entry marked `← this session` in `peers` is you; do not treat it as another session.
- These tools never modify another session; the only writer is `announce` (appends to `~/.dsh/cross-session/board.jsonl`). Board notes expire and are deleted automatically — default 24h, override per note with `ttl_minutes` or server-wide with `CROSS_SESSION_BOARD_TTL_MINUTES`.
- If another session is already doing the same thing: **do not duplicate it** — tell the user first.
- If `overlaps` reports `⚠ CONFLICT` or "two sessions both ran git": stop and tell the user, and suggest a `git worktree` on one side (the `using-git-worktrees` skill).
- Session logs are appended live, so `peers` shows state from seconds ago, not history.
