---
name: clear-debt-ratchet
description: Fix every item in the style debt log that /debt-ratchet wrote. Spawns one helper per file. Use when the user says "/clear-debt-ratchet", "/clear-debt-ratchet <max helpers>", or "clear the style debt log".
allowed-tools: Bash(bun *)
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/clear-debt-ratchet/SkillBodyEmitter.ts" <<'CLEARDEBTRATCHETEOF'
$ARGUMENTS
CLEARDEBTRATCHETEOF
```
