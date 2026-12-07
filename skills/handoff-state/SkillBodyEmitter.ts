#!/usr/bin/env bun
// Prints the whole /handoff-state skill body. Use: bun SkillBodyEmitter.ts <session id>
// Claude Code adds the text of the caller after this body.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Old SKILL.md steps, disabled on 2026-12-05. The live text is in the format functions below.
// 1. The project root is: !`git rev-parse --show-toplevel 2>/dev/null || pwd`
// 2. The folder name is `.idleState`.
// 3. The stamp is: !`date +%Y-%m-%d-%H%M`
// 4. The session id is `${CLAUDE_SESSION_ID}`. The file name uses its first 8 characters.
// 5. Make the JSON object that describes this chat. Fill the template of the section `JSON template`.
//    Add a top-level `sessionId` key. Its value is the full session id.
// 6. Use the Write tool. Write the JSON to `<project root>/<folder name>/<stamp>-<session id 8>.json`.
// 7. Use the Bash tool. Run `bun "${CLAUDE_SKILL_DIR}/setCommittedFromGit.ts" "<the state file path>"`. The script sets each `isCommitted` value from git. The script also sets `createdTasks` and `finishedTasks` from the chat log.
// 8. Use the Bash tool. Run `bun "${CLAUDE_SKILL_DIR}/../../idle-state/journal/checkJournalProofs.ts" "<the state file path>" "<project root>"`. The script checks the `proof` of each `journal` entry. The project root is the folder that holds the folder of the state file. When the script exits with 0, continue with the next step. When the script lists entries that are not good, use the Read tool to read the state file again. Correct the listed entries with the Edit tool. Then run the same command again. When the script fails and lists no entry, continue with the next step.
// 9. Use the Bash tool. Run `bun "${CLAUDE_SKILL_DIR}/../../idle-state/journal/addJournalFromState.ts" "<the state file path>" ~/.claude/projects/*/${CLAUDE_SESSION_ID}.jsonl "<project root>"`. The script adds the `journal` entries to the project journal. The project root is the folder that holds the folder of the state file. When the script fails, continue with the next step.
// 10. Use the Write tool. Write `*` and a newline to `<project root>/<folder name>/.gitignore`. Git then ignores the state files.
// 11. Reply with only the file path. When the script of step 8 or step 9 failed with an error, add the error to the reply.
// ## JSON template
// !`cat "${CLAUDE_PLUGIN_ROOT}/shared/idle-state-template.json"`
// The old rules are unchanged: they are the lines of listFileRules and listJournalRules.

function listFileRules(): string[] {
    return [
        "- Steps 1 to 5 need no tool. Their values are on this page.",
        "- Use the Bash tool only for steps 7, 8 and 9.",
        "- For steps 7, 8 and 9, use one Bash call for each step. Step 8 can need more than one run of its command. Each call holds only the command of its step, with each path written in full. Do not add a shell variable, `;`, `&&`, `echo` or a second command. A changed command asks the user for permission.",
        "- When the prompt gives a file path for the handoff file, write the JSON to exactly that path. That path replaces the path of steps 1, 2, 3, 4 and 6. Write the `.gitignore` of step 10 into the folder of that path. Do not find the project root yourself.",
        "- Write only JSON in the file. Do not use a code fence.",
        "- Replace each example value in the template with a real value.",
        "- Use an empty array when there is nothing to say.",
        "- For `runningPrograms`, give the exact command line that started each program.",
        "- Keep each section under 150 words. This limit does not apply to `journal`.",
    ];
}

function listJournalRules(): string[] {
    return [
        "- In `journal`, add one entry for each new part of the work, change of direction, distraction, blocker, dropped idea or finished feature. Do not add one entry for each prompt.",
        "- In `journal`, add only work since the last handoff of this chat. Put the entries in time order.",
        "- In each `journal` entry, `promptStart` is the first 12 words of the prompt that started the work. The prompt is a user prompt or a message from another chat. For a message from another chat, use the first 12 words of the text inside the cross-session-message tag, not the line before the tag. Copy the words exactly.",
        "- For a slash command, do not use the first 12 words: `promptStart` is only the first tag of the stored text, for example `<command-message>matkat-hooks:handoff-state</command-message>`. The name in this tag has no first `/` and keeps the plugin prefix. Do not write the typed `/` line.",
        "- In each `journal` entry, `sentence` is one sentence of what was worked on, and `proof` is a commit hash, a task number that exists in the task list now (`task 12`), or a file name.",
        "- Never leave `proof` empty. Write `none` only when `kind` is distraction, blocked or dropped. An entry of kind work or finished needs a real proof.",
        "- In each `journal` entry, `kind` is one of: work, distraction (work off the starting goal of this chat), blocked (stopped by something outside the control of this chat), dropped (an idea the user abandoned), finished.",
        "- When there is no work to add, `journal` is an empty array.",
        "- Write the file only with the Write tool. Step 7 then updates it.",
        "- After step 7, change the file only with the Edit tool, to correct the entries that step 8 lists. A new Write loses the values of step 7 and step 8.",
    ];
}

function getProjectRoot(workingFolder: string): string {
    const result = spawnSync("git", ["-C", workingFolder, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    if (result.status !== 0)
        return workingFolder;
    return result.stdout.trim();
}

function formatTwoDigits(value: number): string {
    return String(value).padStart(2, "0");
}

function formatStamp(now: Date): string {
    const date = `${now.getFullYear()}-${formatTwoDigits(now.getMonth() + 1)}-${formatTwoDigits(now.getDate())}`;
    return `${date}-${formatTwoDigits(now.getHours())}${formatTwoDigits(now.getMinutes())}`;
}

function formatSetupSteps(sessionId: string, projectRoot: string, stamp: string): string[] {
    return [
        `1. The project root is: ${projectRoot}`,
        "2. The folder name is `.idleState`.",
        `3. The stamp is: ${stamp}`,
        `4. The session id is \`${sessionId}\`. The file name uses its first 8 characters.`,
        "5. Make the JSON object that describes this chat. Fill the template of the section `JSON template`.",
        "   Add a top-level `sessionId` key. Its value is the full session id.",
        `6. Use the Write tool. Write the JSON to \`${projectRoot}/.idleState/${stamp}-${sessionId.slice(0, 8)}.json\`.`,
    ];
}

// The script paths stay unresolved: the allowed-tools patterns of SKILL.md hold the same text.
function formatScriptSteps(sessionId: string): string[] {
    const committedScript = `${import.meta.dirname}/setCommittedFromGit.ts`;
    const proofScript = `${import.meta.dirname}/../../idle-state/journal/checkJournalProofs.ts`;
    const journalScript = `${import.meta.dirname}/../../idle-state/journal/addJournalFromState.ts`;
    return [
        `7. Use the Bash tool. Run \`bun "${committedScript}" "<the state file path>"\`. The script sets each \`isCommitted\` value from git. The script also sets \`createdTasks\` and \`finishedTasks\` from the chat log.`,
        `8. Use the Bash tool. Run \`bun "${proofScript}" "<the state file path>" "<project root>"\`. The script checks the \`proof\` of each \`journal\` entry. The project root is the folder that holds the folder of the state file. When the script exits with 0, continue with the next step. When the script lists entries that are not good, use the Read tool to read the state file again. Correct the listed entries with the Edit tool. Then run the same command again. When the script fails and lists no entry, continue with the next step.`,
        `9. Use the Bash tool. Run \`bun "${journalScript}" "<the state file path>" ~/.claude/projects/*/${sessionId}.jsonl "<project root>"\`. The script adds the \`journal\` entries to the project journal. The project root is the folder that holds the folder of the state file. When the script fails, continue with the next step.`,
    ];
}

function formatEndSteps(projectRoot: string): string[] {
    return [
        `10. Use the Write tool. Write \`*\` and a newline to \`${projectRoot}/.idleState/.gitignore\`. Git then ignores the state files.`,
        "11. Reply with only the file path. When the script of step 8 or step 9 failed with an error, add the error to the reply.",
    ];
}

export function buildSkillBody(sessionId: string, workingFolder: string, now: Date, templatePath: string): string {
    if (sessionId === "")
        throw new Error("the session id is missing: run bun SkillBodyEmitter.ts <session id>");
    const template = readFileSync(templatePath, "utf8").trim();
    const projectRoot = getProjectRoot(workingFolder);
    const steps = [...formatSetupSteps(sessionId, projectRoot, formatStamp(now)), ...formatScriptSteps(sessionId), ...formatEndSteps(projectRoot)];
    const rules = [...listFileRules(), ...listJournalRules()];
    const intro = "# handoff-state\n\nWrite a state file for this chat. A fresh chat reads it and continues the work.";
    return `${intro}\n\n## Steps\n${steps.join("\n")}\n\n## JSON template\n${template}\n\n## Rules\n${rules.join("\n")}\n`;
}

function main(): void {
    const sessionId = process.argv[2] ?? "";
    const templatePath = `${import.meta.dirname}/../../shared/idle-state-template.json`;
    process.stdout.write(buildSkillBody(sessionId, process.cwd(), new Date(), templatePath));
}

if (import.meta.main)
    main();
