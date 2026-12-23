// test-helpers Runs checkJob.ts on a failingTest job of one test file.
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { createJob, createJobRepo, executeJobCheck, getBunTest, storeJobs } from "./checkJobTestHelpers.ts";

export function readFailingCheck(files: Record<string, string>, fileName: string): string {
    const repo = createJobRepo(files);
    storeJobs(repo, createJob(repo, fileName, WorkType.FailingTest));
    const run = executeJobCheck(repo);
    if (run.status !== 0)
        throw new Error(run.stderr);
    return run.stdout;
}

export function getSleepingTestFiles(testScript: string): Record<string, string> {
    return { "a.test.ts": getBunTest("await Bun.sleep(300);"), "package.json": JSON.stringify({ scripts: { test: testScript } }) };
}
