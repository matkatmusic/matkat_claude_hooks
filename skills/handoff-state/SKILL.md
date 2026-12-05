---
name: handoff-state
description: Write the idle-state handoff JSON for this chat so a fresh chat can continue. Use when the user says "/handoff-state" or "hand off this session".
allowed-tools: Bash(bun "${CLAUDE_SKILL_DIR}/setCommittedFromGit.ts" *), Bash(bun "${CLAUDE_SKILL_DIR}/../../idle-state/journal/addJournalFromState.ts" *), Read(//**/shared/idle-state-template.json), Edit(//**/.idleState/*.json), Edit(//**/.idleState/.gitignore)
---

# handoff-state

Write a state file for this chat. A fresh chat reads it and continues the work.

## Steps
1. The project root is: !`git rev-parse --show-toplevel 2>/dev/null || pwd`
2. The folder name is `.idleState`.
3. The stamp is: !`date +%Y-%m-%d-%H%M`
4. The session id is `${CLAUDE_SESSION_ID}`. The file name uses its first 8 characters.
5. Make the JSON object that describes this chat. Fill the template of the section `JSON template`.
   Add a top-level `sessionId` key. Its value is the full session id.
6. Use the Write tool. Write the JSON to `<project root>/<folder name>/<stamp>-<session id 8>.json`.
7. Use the Bash tool. Run `bun "${CLAUDE_SKILL_DIR}/setCommittedFromGit.ts" "<the state file path>"`. The script sets each `isCommitted` value from git. The script also sets `createdTasks` and `finishedTasks` from the chat log.
8. Use the Bash tool. Run `bun "${CLAUDE_SKILL_DIR}/../../idle-state/journal/addJournalFromState.ts" "<the state file path>" ~/.claude/projects/*/${CLAUDE_SESSION_ID}.jsonl "<project root>"`. The script adds the `journal` entries to the project journal. The project root is the folder that holds the folder of the state file. When the script fails, continue with the next step.
9. Use the Write tool. Write `*` and a newline to `<project root>/<folder name>/.gitignore`. Git then ignores the state files.
10. Reply with only the file path. When the script of step 8 failed, add its error to the reply.

## JSON template
!`cat "${CLAUDE_PLUGIN_ROOT}/shared/idle-state-template.json"`

## Rules
- Steps 1 to 5 need no tool. Their values are on this page.
- Use the Bash tool only for steps 7 and 8.
- For steps 7 and 8, use one Bash call for each step. Each call holds only the command of its step, with each path written in full. Do not add a shell variable, `;`, `&&`, `echo` or a second command. A changed command asks the user for permission.
- When the prompt gives a file path for the handoff file, write the JSON to exactly that path. That path replaces the path of steps 1, 2, 3, 4 and 6. Write the `.gitignore` of step 9 into the folder of that path. Do not find the project root yourself.
- Write only JSON in the file. Do not use a code fence.
- Replace each example value in the template with a real value.
- Use an empty array when there is nothing to say.
- For `runningPrograms`, give the exact command line that started each program.
- Keep each section under 150 words. This limit does not apply to `journal`.
- In `journal`, add one entry for each new part of the work, change of direction, distraction, blocker, dropped idea or finished feature. Do not add one entry for each prompt.
- In `journal`, add only work since the last handoff of this chat. Put the entries in time order.
- In each `journal` entry, `promptStart` is the first 12 words of the prompt that started the work. The prompt is a user prompt or a message from another chat. For a message from another chat, use the first 12 words of the text inside the cross-session-message tag, not the line before the tag. Copy the words exactly.
- For a slash command, do not use the first 12 words: `promptStart` is only the first tag of the stored text, for example `<command-message>matkat-hooks:handoff-state</command-message>`. The name in this tag has no first `/` and keeps the plugin prefix. Do not write the typed `/` line.
- In each `journal` entry, `sentence` is one sentence of what was worked on, and `proof` is a commit hash, task number or file name.
- Never leave `proof` empty. When there is no commit hash, task number or file name, write `none`.
- In each `journal` entry, `kind` is one of: work, distraction (work off the starting goal of this chat), blocked (stopped by something outside the control of this chat), dropped (an idea the user abandoned), finished.
- When there is no work to add, `journal` is an empty array.
- Write the file only with the Write tool. Step 7 then updates it.
