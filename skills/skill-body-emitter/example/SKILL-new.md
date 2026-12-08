---
name: say-hello
description: prints out 'hello' and a username
argument-hint: <username>
allowed-tools: Bash(bun "${CLAUDE_PLUGIN_ROOT}/skills/say-hello/skillBodyEmitter.ts" *)
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/say-hello/skillBodyEmitter.ts" <<'HEREDOC'
$ARGUMENTS
HEREDOC
```
