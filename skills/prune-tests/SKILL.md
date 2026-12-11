---
name: prune-tests
description: Find the tests of the current git repo that do no useful work and turn them off with comment marks. One agent proposes, a second agent judges each proposal, and a kept test is not checked again until its text changes. Use when the user says "/prune-tests <max agents>" or "prune the tests".
allowed-tools: Bash(bun *), Workflow
argument-hint: <max agents>
---

```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/prune-tests/skillBodyEmitter.ts" <<'PRUNETESTSEOF'
$ARGUMENTS
PRUNETESTSEOF
```
