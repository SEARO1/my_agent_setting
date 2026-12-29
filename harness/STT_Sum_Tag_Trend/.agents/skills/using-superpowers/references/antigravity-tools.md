# Antigravity (`agy`) Tool Mapping

Skills speak in actions ("dispatch a subagent", "create a todo", "read/edit a file"). On Antigravity (`agy`) these resolve to the tools below. For T3 Code 3-agent routing (`[NEON]`, `[DS-FLASH]`, `[HELIUM]`), [`t3.md`](../../../../t3.md) and [`agy.md`](../../../../agy.md) govern.

| Action skills request | Antigravity equivalent |
| --- | --- |
| Dispatch a subagent (`Subagent (general-purpose):` template) | `invoke_subagent` with `TypeName: "self"` (full capability) or `"research"` (read-only), or `delegate_task` in T3 Code 3-agent mode (`t3.md`) |
| Task tracking ("create a todo", "mark complete") | `update_steps` (live checklist; always send the full ordered list). **Not** `manage_task`, which manages background processes (`list`/`kill`/`status`/`send_input`) |
| Read / create / modify files | `read_file`, `write_file`, `edit_file` |
| Multi-choice user clarification | `ask_question` |

## Task tracking

Use `update_steps` on multi-step tasks (3–12 steps): call it when starting the first step, mark each finished step `done` as you move to the next, and mark every step `done` before writing your final reply. Never use `manage_task` as a checklist.
