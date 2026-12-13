---
name: debt-ratchet
description: Scan every file in the current git repo with the debt-ratchet and comment hook code, and write the style debt log. Use when the user says "/debt-ratchet" or "write the style debt log".
---

# debt-ratchet

This skill scans every .ts, .html, .css, and .py file in this git repo. It uses the code of the debt-ratchet hook and the comment hooks. It writes the style debt log.

## Steps
1. Use the Bash tool with `timeout: 600000`. Run `bun "${CLAUDE_SKILL_DIR}/../../debt-ratchet/debtRatchetReport.ts"` from the repo root. Do not run it in the background.
2. Tell the user the total and the log path from the command output.
3. If the output says that file names break the naming rule, no file changed. Tell the user to run `/clear-debt-ratchet` to rename them, then `/debt-ratchet` again. Then stop.
4. Tell the user what the scan changed. Then tell the user to check these changes with `git diff`.
    - The scan ran `eslint --fix` on TypeScript, html, and css files.
    - The scan ran `ruff check --fix` and `ruff format` on .py files.
    - The scan joined wrapped `//` and `#` comments.
    - If the output has a "left for you" line, tell the user each .py file in it. That file does not parse, and the scan skipped it.
5. Tell the user to run `/clear-debt-ratchet` to fix the debt in the log.

## Rules
- Do not fix the debt in this skill.
- If the command failed, show the error. Do not run the command again.
