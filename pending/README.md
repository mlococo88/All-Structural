# Pending logs

One file per tool, named like its fix log: `pending/<tool file name without .html>.md`, or `pending/<folder name>.md` for a folder tool (`pending/steel-bridge.md`, `pending/ps-bridge.md`). Each holds that tool's open items, the decisions waiting on the engineer, and notes left by other chats.

What it's for: the engineer works on each app in its own chat. When a chat finds an issue in a **different** tool, it writes the note into that tool's pending log. It doesn't fix the other tool or ask the engineer to retype the note. The chat for that tool picks the note up next time.

## Rules

- **Before working on a tool**, read its pending log. Tell the engineer about any notes from other chats that bear on the task.
- **Found an issue in another tool?** Add one bullet at the end of that log's "Notes from other chats" list. Don't change the other tool's code (CLAUDE.md §7). If the tool has no log yet, create one from the template below.
- A note may go in any PR, whatever tool the PR is for. A note-only change can also be its own small PR.
- **Closing an item:** the PR that fixes or decides an item deletes its line from the pending log. The record goes in the fix log, as usual.
- **Questions waiting on the engineer** go in the section "Questions for the engineer" at the top of the log, one numbered item each, with the numbers and a recommendation. Results the engineer should look at again go under "To check in past work".
- **Checks only the engineer can do** (printed-spec checks, CAD round trips, trying it in a real browser) go under "Engineer checks and decisions".
- **The home page shows these logs** (`tools.html`, the button beside each tool).
- **Decisions by the engineer:** when the engineer answers an open question, write the answer under the item with the date, or close it if the PR carries it out.
- **Public repository:** never write project names, client data, file contents from the private repositories, or tokens in a pending log. Describe the case generically, e.g. "a 3-span RIDOT bridge with 35° skew".
- **Merge conflicts:** two PRs adding notes to the same log conflict only in the list. Resolve by keeping both bullets.

## Note format

```
- 2026-12-03, from the <tool> chat (#PR if any): <what was found, where (file / function / tab)>, <why it matters (wrong result, missing check, display)>, <the governing provision if known>. Suggested fix or question for the engineer: <...>.
```

Mark a note **[CALC]** when it could change a computed result (CLAUDE.md §4 applies to the fix).

## Template for a new log

```
# Pending: <tool title>

Open items, decisions for the engineer and notes from other chats for `<tool file or folder>`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
```
