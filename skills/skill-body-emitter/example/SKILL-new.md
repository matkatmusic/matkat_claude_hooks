---
name: say-hello
description: prints out 'hello' and a username
argument-hint: <username>
---

```!
"${CLAUDE_PLUGIN_ROOT}/skills/say-hello/SkillBodyEmitter.ts" <<'SAYHELLOEOF'
$ARGUMENTS
SAYHELLOEOF
```