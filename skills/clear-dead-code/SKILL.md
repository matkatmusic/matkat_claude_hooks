---
name: clear-dead-code
description: Remove commented-out code from a file or folder. Use when the user says "/clear-dead-code <path>" or "clear dead code".
argument-hint: <path>
disable-model-invocation: true
allowed-tools: Bash(bun "${CLAUDE_PLUGIN_ROOT}/skills/clear-dead-code/skillBodyEmitter.ts" *)
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/clear-dead-code/skillBodyEmitter.ts" <<'CLEARDEADCODEEOF'
$ARGUMENTS
CLEARDEADCODEEOF
```
