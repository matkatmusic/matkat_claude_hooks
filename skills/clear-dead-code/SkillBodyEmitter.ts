#!/usr/bin/env bun
// Prints the whole /clear-dead-code skill body. Use: bun SkillBodyEmitter.ts, with the typed path on stdin.
import { readFileSync } from "node:fs";

// Old SKILL.md body, disabled on 2026-12-07. The live text is in buildSkillBody.
// # clear-dead-code
// Remove commented-out code from a file or a folder.
// ## Steps
// 1. Run `bun "${CLAUDE_SKILL_DIR}/clearDeadCode.ts" <path>`.
// 2. Show the user the script output.
// 3. Tell the user to review the removals with `git diff`. Do not commit.
// ## Rules
// - This skill removes code on purpose. The "comment out, do not delete" rule does not apply to it.
// - Do not edit the removed lines back.
// - If the script fails, show the error.

function wrapShellWord(text: string): string {
    return `'${text.replaceAll("'", `'\\''`)}'`;
}

export function buildSkillBody(typedText: string): string {
    const typedPath = typedText.trim();
    const intro = "# clear-dead-code\n\nRemove commented-out code from a file or a folder.";
    const hasPath = typedPath !== "";
    if (!hasPath)
        return `${intro}\n\nThe user typed no path. Ask the user for the path of a file or a folder. Then stop. Run no command.\n`;
    const command = `bun "${import.meta.dirname}/clearDeadCode.ts" ${wrapShellWord(typedPath)}`;
    return `${intro}

## Steps
1. Run this command:
\`\`\`bash
${command}
\`\`\`
2. Show the user the script output.
3. Tell the user to review the removals with \`git diff\`. Do not commit.

## Rules
- This skill removes code on purpose. The "comment out, do not delete" rule does not apply to it.
- Do not edit the removed lines back.
- If the script fails, show the error.
`;
}

if (import.meta.main)
    process.stdout.write(buildSkillBody(readFileSync(0, "utf8")));
