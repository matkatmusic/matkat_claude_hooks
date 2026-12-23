// test-helpers Runs checkJob.ts on a failingTest job and counts the runs of its test file.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { createJob, createJobRepo, executeJobCheck, storeJobs } from "./checkJobTestHelpers.ts";

export function countRunsOfCheck(files: Record<string, string>, fileName: string): { runCount: number; stdout: string } {
    const repo = createJobRepo(files);
    storeJobs(repo, createJob(repo, fileName, WorkType.FailingTest));
    const run = executeJobCheck(repo);
    if (run.status !== 0)
        throw new Error(run.stderr);
    return { runCount: readFileSync(join(repo, "runs.txt"), "utf8").length, stdout: run.stdout };
}
