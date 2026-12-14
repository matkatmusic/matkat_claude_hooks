#!/usr/bin/env bun
// Usage: bun runProgramOnce.ts <call number> <program file> <program arguments...>
import { spawnSync } from "node:child_process";
// import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
// import { getAnswersFolder, getLeftForYouPath } from "./fixWorkflowFolder.ts";
import { getAnswersFolder } from "./fixWorkflowFolder.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";

// // One line goes into the report file one time, also when two laps give it.
// function listUnwrittenLines(lines: string[], reportPath: string): string[] {
//     const hasReport = existsSync(reportPath);
//     const writtenLines = new Set(hasReport ? readFileSync(reportPath, "utf8").split("\n") : []);
//     const unwrittenLines: string[] = [];
//     for (const line of lines) {
//         const isWritten = writtenLines.has(line);
//         if (isWritten)
//             continue;
//         writtenLines.add(line);
//         unwrittenLines.push(line);
//     }
//     return unwrittenLines;
// }
//
// // A helper answers "none" when it leaves nothing: that line is not for the user.
// function listRealLines(lines: string[]): string[] {
//     const realLines: string[] = [];
//     for (const line of lines) {
//         const isEmptyAnswer = /^left for you:\s*(none|nothing)\.?\s*$/i.test(line);
//         if (!isEmptyAnswer)
//             realLines.push(line);
//     }
//     return realLines;
// }
//
// function moveLeftForYouToDisk(answer: Record<string, unknown>, shortAnswer: Record<string, unknown>, repoRoot: string): void {
//     const reportPath = getLeftForYouPath(repoRoot);
//     // const lines = listUnwrittenLines(answer.leftForYou as string[], reportPath);
//     const lines = listUnwrittenLines(listRealLines(answer.leftForYou as string[]), reportPath);
//     let text = "";
//     for (const line of lines)
//         text += `${line}\n`;
//     appendFileSync(reportPath, text);
//     shortAnswer.leftForYou = undefined;
//     shortAnswer.leftForYouCount = lines.length;
// }

function replaceFilesWithDebtByCount(answer: Record<string, unknown>, shortAnswer: Record<string, unknown>, logPath: string): void {
    shortAnswer.filesWithDebt = undefined;
    shortAnswer.filesWithDebtCount = (answer.filesWithDebt as unknown[]).length;
    shortAnswer.debtLogPath = logPath;
}

// A long list stays on disk and the answer holds its count: the chat report cannot hold it.
// function writeLongLists(answer: Record<string, unknown>, repoRoot: string, logPath: string): Record<string, unknown> {
function writeLongLists(answer: Record<string, unknown>, logPath: string): Record<string, unknown> {
    const shortAnswer = { ...answer };
    // const hasLeftForYou = "leftForYou" in answer;
    // if (hasLeftForYou)
    //     moveLeftForYouToDisk(answer, shortAnswer, repoRoot);
    const hasFilesWithDebt = "filesWithDebt" in answer;
    if (hasFilesWithDebt)
        replaceFilesWithDebtByCount(answer, shortAnswer, logPath);
    return shortAnswer;
}

function formatEscapeSequence(character: string): string {
    const characterCode = character.charCodeAt(0);
    const hexDigits = characterCode.toString(16);
    const paddedHexDigits = hexDigits.padStart(4, "0");
    return `\\u${paddedHexDigits}`;
}

// The workflow tool refuses hidden characters in a script, so each one becomes an escape code.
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
    // const answer = writeLongLists(JSON.parse(run.stdout), repoRoot, logPath);
    const answer = writeLongLists(JSON.parse(run.stdout), logPath);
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
