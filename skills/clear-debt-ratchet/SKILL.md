---
name: clear-debt-ratchet
# description: Scan the current git repo, submodules included, and fix the style debt of the whole project in one run of a workflow, lap after lap, until the debt is 0, a lap makes no progress, or one phase starts 10 laps. The test step runs the full test suite and the tests of each changed submodule. A file with a function that cannot be renamed is left for the user. The debt is fixed in four phases in order: tests, split, names, rest. Spawns one helper per group of files (default 1 file). Use when the user says "/clear-debt-ratchet", "/clear-debt-ratchet <max helpers> <files per helper>", "/clear-debt-ratchet tests", "/clear-debt-ratchet split", "/clear-debt-ratchet names", "/clear-debt-ratchet rest", or "clear the style debt log".
# description: Fix all style debt of the current git repo and its submodules in a loop with no lap limit. The loop stops when a lap or a code fix makes no progress. It takes <max helpers> <files per helper>. Use when the user says "/clear-debt-ratchet", "/clear-debt-ratchet <max helpers> <files per helper>", or "clear the style debt log".
description: Start a tmux session with an overseer chat and <helpers> helper chats that fix all style debt of the current git repo and its submodules. The walk ends when the debt is 0, and then the session closes. It takes <helpers> (default 4). Use when the user says "/clear-debt-ratchet", "/clear-debt-ratchet <helpers>", or "clear the style debt log".
allowed-tools: Bash(bun *), Workflow
# argument-hint: [tests|split|names|rest] <max helpers> <files per helper>
# argument-hint: <max helpers> <files per helper>
argument-hint: <helpers>
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/clear-debt-ratchet/skillBodyEmitter.ts" <<'CLEARDEBTRATCHETEOF'
$ARGUMENTS
CLEARDEBTRATCHETEOF
```
