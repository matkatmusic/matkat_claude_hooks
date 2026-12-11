---
name: clear-debt-ratchet
description: Scan the current git repo and fix its style debt in one run of a workflow, lap after lap, until the debt is 0, a lap makes no progress, or one phase starts 10 laps. A file with a function that cannot be renamed is left for the user. The debt is fixed in four phases in order: tests, split, names, rest. Spawns one helper per group of files (default 1 file). Use when the user says "/clear-debt-ratchet", "/clear-debt-ratchet <max helpers> <files per helper>", "/clear-debt-ratchet tests", "/clear-debt-ratchet split", "/clear-debt-ratchet names", "/clear-debt-ratchet rest", or "clear the style debt log".
allowed-tools: Bash(bun *), Workflow
argument-hint: [tests|split|names|rest] <max helpers> <files per helper>
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/clear-debt-ratchet/skillBodyEmitter.ts" <<'CLEARDEBTRATCHETEOF'
$ARGUMENTS
CLEARDEBTRATCHETEOF
```
