---
name: clear-debt-ratchet
description: Scan the current git repo and fix its style debt in one run of a workflow, lap after lap, until the debt is 0 or a lap makes no progress. Spawns one helper per group of files (default 1 file). Use when the user says "/clear-debt-ratchet", "/clear-debt-ratchet <max helpers> <files per helper>", or "clear the style debt log".
allowed-tools: Bash(bun *), Workflow
argument-hint: <max helpers> <files per helper>
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/clear-debt-ratchet/skillBodyEmitter.ts" <<'CLEARDEBTRATCHETEOF'
$ARGUMENTS
CLEARDEBTRATCHETEOF
```
