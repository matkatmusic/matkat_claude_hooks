---
name: handoff-state
description: Write the idle-state handoff JSON for this chat so a fresh chat can continue. Use when the user says "/handoff-state" or "hand off this session".
allowed-tools: Bash(bun "${CLAUDE_PLUGIN_ROOT}/skills/handoff-state/skillBodyEmitter.ts" *), Bash(bun "${CLAUDE_SKILL_DIR}/setCommittedFromGit.ts" *), Bash(bun "${CLAUDE_SKILL_DIR}/../../idle-state/journal/checkJournalProofs.ts" *), Bash(bun "${CLAUDE_SKILL_DIR}/../../idle-state/journal/addJournalFromState.ts" *), Read(//**/shared/idle-state-template.json), Read(//**/.idleState/*.json), Edit(//**/.idleState/*.json), Edit(//**/.idleState/.gitignore)
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/handoff-state/skillBodyEmitter.ts" "${CLAUDE_SESSION_ID}"
```
