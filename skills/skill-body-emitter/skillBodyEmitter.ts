#!/usr/bin/env bun
// Writes the steps file and a SKILL.md backup. Use: bun skillBodyEmitter.ts <session id>, path on stdin.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isBlockedParentModel } from "../../block-parent-edits/blockParentEditsModels.ts";
import { generateInstructionsFile, wrapInQuotes, type Instructions } from "./instructionsFile.ts";

// An empty path means no log: the first message of a chat runs before its log exists.
function findChatLog(sessionId: string): string {
    const projectsFolder = `${homedir()}/.claude/projects`;
    for (const projectName of readdirSync(projectsFolder)) {
        const chatLog = `${projectsFolder}/${projectName}/${sessionId}.jsonl`;
        const hasChatLog = existsSync(chatLog);
        if (hasChatLog)
            return chatLog;
    }
    return "";
}

// Old step 8, remove the backup file, disabled on 2026-12-07. The notes in main do it now.
function buildRunNote(instructions: Instructions, sessionId: string): string {
    const instructionsPath = instructions.instructionsPath;
    // -f: the new body file does not exist when the work stopped before step 5.
    const removeCommand = `rm -f ${wrapInQuotes(instructionsPath)} ${wrapInQuotes(instructions.backupPath)} ${wrapInQuotes(instructions.newBodyPath)}`;
    const chatLog = findChatLog(sessionId);
    const hasChatLog = chatLog !== "";
    // With no known model, use the helper note, as the parent-edit hook does.
    let isFableOrOpus = true;
    if (hasChatLog)
        isFableOrOpus = isBlockedParentModel(chatLog);
    // Old sentences with "remove" before approval broke the user's diff command.
    if (isFableOrOpus)
        return `Tell a helper agent to read and follow \`${instructionsPath}\`. You review the work after. Only after the user has looked at the differences and approved, remove the instructions file, the backup file and the new body file: \`${removeCommand}\`\n`;
    return `Read and follow \`${instructionsPath}\`. Only after the user has looked at the differences and approved, remove the instructions file, the backup file and the new body file: \`${removeCommand}\`\n`;
}

function main(): void {
    const instructions = generateInstructionsFile(readFileSync(0, "utf8"), process.cwd(), `${homedir()}/.claude/plugins/cache`);
    const isStopped = instructions.stopBody !== "";
    if (isStopped) {
        process.stdout.write(instructions.stopBody);
        return;
    }
    process.stdout.write(buildRunNote(instructions, process.argv[2]!));
}

if (import.meta.main) {
    main();
}
