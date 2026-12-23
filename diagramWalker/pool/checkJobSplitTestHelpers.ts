// test-helpers Builds a committed repo with split jobs or name jobs, and reads the output of checkJob.ts.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { createJob, createJobRepo, executeJobCheck, storeJobs } from "./checkJobTestHelpers.ts";
import type { Job } from "./workFiles.ts";

export function getBrokenPart(): string {
    return "def get_two():\n    return missing_name\n";
}

export function getOneSource(): string {
    return "def get_one():\n    return 1\n";
}

export function getTypeScriptNestedBad(): string {
    return "export function getOne(): number {\n    function helper_thing(): number {\n        return 1;\n    }\n    return helper_thing();\n}\n";
}

export function getPythonNestedBad(): string {
    return "def get_one():\n    def helper_thing():\n        return 1\n    return helper_thing()\n";
}

// The old files are in git, so only the files of the split are new.
export function createCommittedRepo(files: Record<string, string>): string {
    const repo = createJobRepo(files);
    spawnSync("git", ["add", ...Object.keys(files)], { cwd: repo });
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "base"], { cwd: repo });
    return repo;
}

export function createSplitJob(repo: string, fileName: string, walkName: string = "walk1"): Job {
    const job = createJob(repo, fileName, WorkType.LongFile, walkName);
    job.sentAtSeconds = Math.floor(Date.now() / 1000) - 1;
    return job;
}

export function writeFiles(repo: string, files: Record<string, string>): void {
    for (const [name, text] of Object.entries(files))
        writeFileSync(join(repo, name), text);
}

export function readCheckOutput(repo: string): string {
    const run = executeJobCheck(repo);
    assert.equal(run.status, 0, run.stderr);
    return run.stdout;
}

export function executeNameJobCheck(files: Record<string, string>, jobFile: string): string {
    const repo = createJobRepo(files);
    storeJobs(repo, createJob(repo, jobFile, WorkType.FunctionName));
    return readCheckOutput(repo);
}
