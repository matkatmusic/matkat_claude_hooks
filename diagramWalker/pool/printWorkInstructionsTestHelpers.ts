// test-helpers Builds a small pool repo with one job and prompt files for printWorkInstructions.ts.
import { mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getPromptsFolder } from "../../skills/clear-debt-ratchet/fixWorkflowFolder.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { createRepoWithFiles, executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { getPoolFolder, writeJobs, type Job } from "./workFiles.ts";

interface PoolRepo {
    repo: string;
    filePath: string;
}

export function createPoolRepo(fileTexts: Record<string, string> = {}): PoolRepo {
    const repo = realpathSync(createRepoWithFiles(fileTexts));
    return { repo, filePath: join(repo, "a.ts") };
}

export function writeJobOfType(poolRepo: PoolRepo, workType: WorkType): void {
    mkdirSync(getPoolFolder(poolRepo.repo), { recursive: true });
    // a twin job reads the name from its debt line
    const twinLines = [`${poolRepo.filePath}: Two functions have the name \`one\`. The other is at b.ts:1.`];
    const plainLines = [`${poolRepo.filePath}: first debt`, `${poolRepo.filePath}: second debt`];
    const lines = workType === WorkType.SameFunctionName ? twinLines : plainLines;
    writeJobs(poolRepo.repo, [{ walkName: "walk1", chatName: "chat1", workType, filePath: poolRepo.filePath, lines, heldPaths: [], sentAtSeconds: 0, isReleased: false }]);
}

export function buildJobOfType(poolRepo: PoolRepo, workType: WorkType): Job {
    return { walkName: "walk1", chatName: "chat1", workType, filePath: poolRepo.filePath, lines: [], heldPaths: [], sentAtSeconds: 0, isReleased: false };
}

export function writePromptFile(poolRepo: PoolRepo, promptName: string, sourcePath: string): string {
    const promptsFolder = getPromptsFolder(poolRepo.repo);
    mkdirSync(promptsFolder, { recursive: true });
    const promptPath = join(promptsFolder, promptName);
    writeFileSync(promptPath, `Fix the style debt of one file: ${sourcePath}\n\nRules.\n`);
    return promptPath;
}

export function writeRefusedPicks(poolRepo: PoolRepo, refusedPicks: Record<string, string[]>): void {
    mkdirSync(getPoolFolder(poolRepo.repo), { recursive: true });
    writeFileSync(join(getPoolFolder(poolRepo.repo), "refusedPicks.json"), JSON.stringify(refusedPicks));
}

export function writeDebtPromptsOfRepo(poolRepo: PoolRepo): void {
    const logPath = executeDebtCommand("findDebtLog.ts", [poolRepo.repo]).stdout.trim();
    const run = executeDebtCommand("writeDebtPrompts.ts", [poolRepo.repo, logPath]);
    if (run.status !== 0)
        throw new Error(run.stderr);
}

export function printInstructions(poolRepo: PoolRepo): ReturnType<typeof executeDebtCommand> {
    return executeDebtCommand("pool/printWorkInstructions.ts", [poolRepo.repo, "walk1"]);
}

export function readFolderTexts(folder: string): Record<string, string> {
    const texts: Record<string, string> = {};
    for (const name of readdirSync(folder, { recursive: true, encoding: "utf8" })) {
        const path = join(folder, name);
        if (statSync(path).isFile())
            texts[name] = readFileSync(path, "utf8");
    }
    return texts;
}
