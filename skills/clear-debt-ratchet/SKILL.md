---
name: clear-debt-ratchet
description: Fix every item in the style debt log that /debt-ratchet wrote. Spawns one helper per group of files (default 1 file). Use when the user says "/clear-debt-ratchet", "/clear-debt-ratchet <max helpers> <files per helper>", or "clear the style debt log".
allowed-tools: Bash(bun *)
argument-hint: <max helpers> <files per helper>
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/clear-debt-ratchet/skillBodyEmitter.ts" <<'CLEARDEBTRATCHETEOF'
$ARGUMENTS
CLEARDEBTRATCHETEOF
```
