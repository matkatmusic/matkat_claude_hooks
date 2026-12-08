#!/usr/bin/env bun
// Removes the dead code of the typed path, then prints the /clear-dead-code skill body with the output.
// Use: bun SkillBodyEmitter.ts, with the typed path on stdin.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";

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

// The shell does not see the typed text, so the outer quote marks and `~/` are handled here.
function readTypedPath(typedText: string): string {
    const unquotedPath = typedText.trim().replace(/^(["'])(.*)\1$/, "$2");
    return unquotedPath.replace(/^~\//, `${homedir()}/`);
}

export function buildSkillBody(typedText: string): string {
    const typedPath = readTypedPath(typedText);
    const hasPath = typedPath !== "";
    if (!hasPath)
        return "Tell the user to type `/clear-dead-code <path>` again with the path of a file or a folder. Then stop.\n";
    
    const hasExistingPath = existsSync(typedPath);
    if (!hasExistingPath)
        throw new Error(`Path does not exist: ${typedPath}`);
    
    const intro = "# clear-dead-code\n\nRemove commented-out code from a file or a folder.";
    const output = execFileSync("bun",[`${import.meta.dirname}/clearDeadCode.ts`, typedPath], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    return `${intro}

The script already ran on the typed path. Its output:
\`\`\`
${output.trimEnd()}
\`\`\`

## Steps
1. Show the user the script output.
2. Tell the user to review the removals with \`git diff\`. Do not commit.

## Rules
- This skill removes code on purpose. The "comment out, do not delete" rule does not apply to it.
- Do not edit the removed lines back.
- If the script fails, show the error.
`;
}

if (import.meta.main)
    process.stdout.write(buildSkillBody(readFileSync(0, "utf8")));
