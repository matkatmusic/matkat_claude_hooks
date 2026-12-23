#!/usr/bin/env bun
// Usage: bun summarizeRound.ts <repoFolder> <round summary file>. Adds the results of one round to the summary file and prints it.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { getPoolFolder } from "./workFiles.ts";

// const PRINTED_LINE_LIMIT = 30;
function getPrintedLineLimit(): number {
    return 30;
}

function moveResultFile(resultsFolder: string, fileName: string, failedLines: string[]): void {
    const resultPath = join(resultsFolder, fileName);
    const result = JSON.parse(readFileSync(resultPath, "utf8"));
    if (result.failureReason !== undefined)
        failedLines.push(`  ${result.filePath} ${result.workType}: ${result.failureReason}`);
    renameSync(resultPath, join(resultsFolder, "summarized", fileName));
}

// Read result files move to results/summarized, so the next round counts only its own jobs.
function collectResultLines(repoFolder: string): { jobCount: number; failedLines: string[] } {
    const resultsFolder = join(getPoolFolder(repoFolder), "results");
    const failedLines: string[] = [];
    let jobCount = 0;
    if (!existsSync(resultsFolder))
        return { jobCount, failedLines };
    mkdirSync(join(resultsFolder, "summarized"), { recursive: true });
    for (const fileName of readdirSync(resultsFolder).sort()) {
        if (!fileName.endsWith(".json"))
            continue;
        jobCount += 1;
        moveResultFile(resultsFolder, fileName, failedLines);
    }
    return { jobCount, failedLines };
}

function readSummaryLines(summaryPath: string): string[] {
    if (!existsSync(summaryPath))
        return [];
    const summaryText = readFileSync(summaryPath, "utf8").trimEnd();
    return summaryText.split("\n");
}

function appendRound(summaryPath: string, jobCount: number, failedLines: string[]): void {
    let roundNumber = 1;
    for (const line of readSummaryLines(summaryPath)) {
        if (line.startsWith("round "))
            roundNumber += 1;
    }
    const headLine = `round ${roundNumber}: ${jobCount} jobs, ${jobCount - failedLines.length} done, ${failedLines.length} failed`;
    mkdirSync(dirname(summaryPath), { recursive: true });
    appendFileSync(summaryPath, `${[headLine, ...failedLines].join("\n")}\n`);
}

export function updateRoundSummary(repoFolder: string, summaryPath: string): string {
    const { jobCount, failedLines } = collectResultLines(repoFolder);
    if (jobCount > 0)
        appendRound(summaryPath, jobCount, failedLines);
    const summaryLines = readSummaryLines(summaryPath);
    if (summaryLines.length === 0)
        return "no job ran";
    const printedLines = summaryLines.slice(0, getPrintedLineLimit());
    const hiddenCount = summaryLines.length - printedLines.length;
    if (hiddenCount > 0)
        printedLines.push(`and ${hiddenCount} more in summary.md`);
    return printedLines.join("\n");
}

function main(): void {
    const [repoFolder, summaryPath] = process.argv.slice(2);
    if (summaryPath === undefined)
        throw new Error("Usage: bun summarizeRound.ts <repoFolder> <round summary file>");
    console.log(updateRoundSummary(repoFolder, summaryPath));
}

if (import.meta.main)
    main();
