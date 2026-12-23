// test-helpers Builds a started pool repo with queued debt lines for takeWork.ts.
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { createTeamFileLock, removeTeamFileLock } from "../../shared/fileLock.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { createPoolRepo, writePromptFile } from "./printWorkInstructionsTestHelpers.ts";
import { getPoolFolder, getQueuePath, readJobs, readLines, writeJobs, writeLines } from "./workFiles.ts";
import { strict as assert } from "node:assert";
import { popNextWork } from "./takeWork.ts";

export interface QueuedRepo {
    repo: string;
    aPath: string;
    bPath: string;
}

// Each of a.ts and b.ts has one prompt file.
export function createQueuedRepo(): QueuedRepo {
    const poolRepo = createPoolRepo();
    const repo = poolRepo.repo;
    mkdirSync(getPoolFolder(repo), { recursive: true });
    for (const workType of Object.values(WorkType))
        writeLines(getQueuePath(repo, workType), []);
    writeJobs(repo, []);
    const queuedRepo = { repo, aPath: poolRepo.filePath, bPath: join(repo, "b.ts") };
    writePromptFile(poolRepo, "a.md", queuedRepo.aPath);
    writePromptFile(poolRepo, "b.md", queuedRepo.bPath);
    return queuedRepo;
}

export function addDebtLine(queuedRepo: QueuedRepo, workType: WorkType, filePath: string): string {
    const queuePath = getQueuePath(queuedRepo.repo, workType);
    const line = `${filePath}: ${workType} debt`;
    // the pool drops a queued file that does not exist
    if (!existsSync(filePath))
        addRepoFile(queuedRepo, relative(queuedRepo.repo, filePath), "");
    writeLines(queuePath, [...readLines(queuePath), line]);
    return line;
}

export function addEditList(queuedRepo: QueuedRepo, promptName: string, editedNames: string[]): void {
    const poolRepo = { repo: queuedRepo.repo, filePath: queuedRepo.aPath };
    const sourcePath = join(queuedRepo.repo, promptName.replace(".md", ".ts"));
    const promptPath = writePromptFile(poolRepo, promptName, sourcePath);
    appendFileSync(promptPath, "Edit only these files:\n");
    for (const name of editedNames)
        appendFileSync(promptPath, `- ${name}\n`);
}

export function addRepoFile(queuedRepo: QueuedRepo, name: string, text: string): string {
    const filePath = join(queuedRepo.repo, name);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, text);
    return filePath;
}

export function assertLongFileJobsReachEachHelper(helperCount: number): void {
    const queued = createQueuedRepo();
    const walkNumbers = [...Array(helperCount).keys()];
    for (const walk of walkNumbers)
        addDebtLine(queued, WorkType.LongFile, addRepoFile(queued, `long${walk}.ts`, ""));
    for (const walk of walkNumbers)
        assert.notEqual(popNextWork(queued.repo, `walk${walk}`, "chat", WorkType.LongFile), undefined);
}

export function markJobOfWalkReleased(queuedRepo: QueuedRepo, walkName: string): void {
    const jobs = readJobs(queuedRepo.repo);
    for (const job of jobs) {
        if (job.walkName === walkName)
            job.isReleased = true;
    }
    writeJobs(queuedRepo.repo, jobs);
}

export function readAllQueuedLines(queuedRepo: QueuedRepo): string[] {
    const lines: string[] = [];
    for (const workType of Object.values(WorkType))
        lines.push(...readLines(getQueuePath(queuedRepo.repo, workType)));
    return lines;
}

function createPopProcess(queuedRepo: QueuedRepo, walkName: string): Bun.Subprocess {
    const modulePath = JSON.stringify(join(import.meta.dir, "takeWork.ts"));
    const code = `import { popNextWork } from ${modulePath}; popNextWork(${JSON.stringify(queuedRepo.repo)}, "${walkName}", "chat", "longFunction");`;
    return Bun.spawn([process.execPath, "-e", code], { stderr: "inherit" });
}

// Holds the pool lock while both processes start. Returns the number of jobs stored under that hold.
export async function popNextWorkInTwoProcesses(queuedRepo: QueuedRepo): Promise<number> {
    const lockedPath = join(getPoolFolder(queuedRepo.repo), "jobs.json");
    createTeamFileLock(lockedPath);
    const runs = [createPopProcess(queuedRepo, "walk1"), createPopProcess(queuedRepo, "walk2")];
    await Bun.sleep(1000);
    const jobCountUnderLock = readJobs(queuedRepo.repo).length;
    removeTeamFileLock(lockedPath);
    for (const run of runs) {
        if (await run.exited !== 0)
            throw new Error("popNextWork failed in a process");
    }
    return jobCountUnderLock;
}

export function printJobOfWalk(queuedRepo: QueuedRepo, flags: string[]): string {
    return executeDebtCommand("pool/takeWork.ts", [queuedRepo.repo, "walk1", ...flags]).stdout;
}
