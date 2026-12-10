---
name: skill-body-emitter
description: Convert a skill to the SkillBodyEmitter format. Use when the user says "/skill-body-emitter <skill path>" or "convert this skill to the emitter format".
allowed-tools: Bash(bun "${CLAUDE_PLUGIN_ROOT}/skills/skill-body-emitter/skillBodyEmitter.ts" *)
argument-hint: <skill path> [--force]
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/skill-body-emitter/skillBodyEmitter.ts" "${CLAUDE_SESSION_ID}" <<'HEREDOC'
$ARGUMENTS
HEREDOC
```
