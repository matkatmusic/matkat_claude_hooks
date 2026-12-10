#!/usr/bin/env bun
// Runs one program call of the loop one time and writes its JSON answer into a script file that the loop reads.
// Usage: bun runProgramOnce.ts <call number> <program file> <program arguments...>
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { getAnswersFolder, getLeftForYouPath } from "./fixWorkflowFolder.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";

// A long list stays on disk and the answer holds its count: it is too long for the report of the chat.
function writeLongLists(answer: Record<string, unknown>, repoRoot: string, logPath: string): Record<string, unknown> {
    const shortAnswer = { ...answer };
    const hasLeftForYou = "leftForYou" in answer;
    if (hasLeftForYou) {
        const lines = answer.leftForYou as string[];
        let text = "";
        for (const line of lines)
            text += `${line}\n`;
        appendFileSync(getLeftForYouPath(repoRoot), text);
        shortAnswer.leftForYou = undefined;
        shortAnswer.leftForYouCount = lines.length;
    }
    const hasFilesWithDebt = "filesWithDebt" in answer;
    if (hasFilesWithDebt) {
        shortAnswer.filesWithDebt = undefined;
        shortAnswer.filesWithDebtCount = (answer.filesWithDebt as unknown[]).length;
        shortAnswer.debtLogPath = logPath;
    }
    return shortAnswer;
}

function formatEscapeSequence(character: string): string {
    return `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`;
}

// The workflow tool refuses hidden characters in a script. It accepts the words Date.now and the like inside a string.
// // D and M stand only inside the strings of a JSON text, so their escape codes are safe.
function formatAnswerScript(answer: Record<string, unknown>): string {
    // const answerText = JSON.stringify(answer).replace(/[^\x20-\x7e]|[DM]/g, formatEscapeSequence);
    const answerText = JSON.stringify(answer).replace(/[^\x20-\x7e]/g, formatEscapeSequence);
    return `export const meta = { name: 'program-answer', description: 'The answer of one program call' }\nreturn ${answerText}\n`;
}

function executeProgramToAnswerFile(programPath: string, programArguments: string[], answerPath: string): void {
    const { repoRoot, logPath } = readDebtPaths(process.cwd());
    const run = spawnSync("bun", [programPath, ...programArguments], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (run.error)
        throw run.error;
    const hasFailed = run.status !== 0;
    if (hasFailed) {
        console.log(`${run.stderr}${run.stdout}`.slice(-2000));
        process.exit(run.status ?? 1);
    }
    mkdirSync(getAnswersFolder(repoRoot), { recursive: true });
    const answer = writeLongLists(JSON.parse(run.stdout), repoRoot, logPath);
    writeFileSync(answerPath, formatAnswerScript(answer));
}

function main(): void {
    const [callNumber, programPath, ...programArguments] = process.argv.slice(2);
    const { repoRoot } = readDebtPaths(process.cwd());
    const answerPath = `${getAnswersFolder(repoRoot)}/${callNumber}.workflow.js`;
    const hasAnswer = existsSync(answerPath);
    if (!hasAnswer)
        executeProgramToAnswerFile(programPath, programArguments, answerPath);
    console.log(`answer file: ${answerPath}`);
}

if (import.meta.main)
    main();
