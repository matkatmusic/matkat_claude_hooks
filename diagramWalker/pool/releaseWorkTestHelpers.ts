// test-helpers Builds a git repo with one open job, its queues and its attention list for releaseWork.ts.
import { existsSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRepo } from "../../skills/clear-debt-ratchet/renameDebtTestHelper.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { getTypeScriptPickFiles } from "../applyCommandsTestHelpers.ts";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { getPoolFolder, getQueuePath, readJobs, readLines, writeJobs, writeLines, type Job } from "./workFiles.ts";

export function createReleaseRepo(workType: WorkType = WorkType.FileName, extraFiles: Record<string, string> = {}): string {
    // Without the ignore line, a file rename also rewrites the paths in the queue files.
    const repo = createRepo({ ...getTypeScriptPickFiles(), ...extraFiles, ".gitignore": ".claude_hooks/\n" });
    const filePath = join(repo, "a_b.ts");
    mkdirSync(getPoolFolder(repo), { recursive: true });
    writeJobs(repo, [{ walkName: "walk1", chatName: "chat1", workType, filePath, lines: [`${filePath}: bad file name`], heldPaths: [filePath], sentAtSeconds: 0, isReleased: false }]);
    for (const queuedType of Object.values(WorkType))
        writeLines(getQueuePath(repo, queuedType), []);
    writeLines(getQueuePath(repo, WorkType.Other), [`${filePath}: queued debt`, `${join(repo, "a_b.test.ts")}: queued debt`, `${join(repo, "importer.ts")}: queued debt`]);
    writeLines(join(getPoolFolder(repo), "needsAttention.txt"), []);
    return repo;
}

// Each queued file gets an old change time, and the job a send time after it.
export function setJobSentAfterFileChanges(repo: string): void {
    const nowSeconds = Math.floor(Date.now() / 1000);
    for (const name of ["a_b.ts", "a_b.test.ts", "importer.ts"])
        utimesSync(join(repo, name), nowSeconds - 100, nowSeconds - 100);
    const [job] = readJobs(repo);
    writeJobs(repo, [{ ...job, sentAtSeconds: nowSeconds - 10 }]);
}

export function executeRelease(repo: string, releaseArgs: string[], walkName = "walk1"): void {
    const run = executeDebtCommand("pool/releaseWork.ts", [repo, walkName, ...releaseArgs]);
    if (run.status !== 0)
        throw new Error(run.stderr);
}

export function addOpenJob(repo: string, walkName: string, fileName = "a_b.ts"): void {
    const [firstJob] = readJobs(repo);
    const filePath = join(repo, fileName);
    writeJobs(repo, [...readJobs(repo), { ...firstJob, walkName, filePath, lines: [`${filePath}: bad file name`], heldPaths: [filePath], isReleased: false }]);
}

export function setHeldPaths(repo: string, fileNames: string[]): void {
    const [job] = readJobs(repo);
    const heldPaths: string[] = [];
    for (const fileName of fileNames)
        heldPaths.push(join(repo, fileName));
    writeJobs(repo, [{ ...job, heldPaths }]);
}

export function readJobByName(repo: string, walkName: string): Job {
    let foundJob: Job | undefined = undefined;
    for (const job of readJobs(repo)) {
        if (job.walkName === walkName)
            foundJob = job;
    }
    return foundJob as Job;
}

export function createNamedFunctionFiles(names: string[]): Record<string, string> {
    const fileTexts: Record<string, string> = {};
    for (const name of names)
        fileTexts[`${name}.ts`] = `export function get_${name}(): number {\n    return 1;\n}\n`;
    return fileTexts;
}

export function isEveryJobReleased(repo: string): boolean {
    for (const job of readJobs(repo)) {
        if (!job.isReleased)
            return false;
    }
    return true;
}

export function readResultOfWalk(repo: string, walkName: string): Record<string, unknown> {
    return JSON.parse(readFileSync(join(getPoolFolder(repo), "results", `${walkName}.json`), "utf8"));
}

export function buildFunctionPicksText(repo: string): string {
    return JSON.stringify([{ path: join(repo, "a_b.ts"), oldName: "get_user_name", newName: "getUserName", line: 1 }]);
}

export function buildFilePicksText(repo: string): string {
    return JSON.stringify([{ path: join(repo, "a_b.ts"), newStem: "userName" }]);
}

export function readReleasedJob(repo: string): Job {
    return readJobs(repo)[0];
}

export function existsResultFile(repo: string, walkName = "walk1"): boolean {
    return existsSync(join(getPoolFolder(repo), "results", `${walkName}.json`));
}

export function readResult(repo: string): Record<string, unknown> {
    return JSON.parse(readFileSync(join(getPoolFolder(repo), "results", "walk1.json"), "utf8"));
}

export function readAttentionEntries(repo: string): string[] {
    return readLines(join(getPoolFolder(repo), "needsAttention.txt"));
}

export function readOtherQueue(repo: string): string[] {
    return readLines(getQueuePath(repo, WorkType.Other));
}

export function readRefusedPicksFile(repo: string): Record<string, string[]> {
    return JSON.parse(readFileSync(join(getPoolFolder(repo), "refusedPicks.json"), "utf8"));
}

export function writeRefusedPicksFile(repo: string, refusedPicks: Record<string, string[]>): void {
    writeFileSync(join(getPoolFolder(repo), "refusedPicks.json"), JSON.stringify(refusedPicks));
}

export function readPickFileText(repo: string): string {
    return readFileSync(join(repo, "a_b.ts"), "utf8");
}
