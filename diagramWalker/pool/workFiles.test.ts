import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { getPoolFolder, getQueuePath, readJobs, readLines, writeJobs, writeLines, type Job } from "./workFiles.ts";

test("test_writeLines_then_readLines_gives_the_same_lines", () => {
    // Make a repo folder with a pool folder.
    const repoFolder = mkdtempSync(join(tmpdir(), "workFiles-"));
    mkdirSync(getPoolFolder(repoFolder), { recursive: true });
    const queuePath = getQueuePath(repoFolder, WorkType.LongFile);
    // Write two lines, then read them back.
    writeLines(queuePath, ["/a.ts: first", "/b.ts: second"]);
    expect(readLines(queuePath)).toEqual(["/a.ts: first", "/b.ts: second"]);
});

test("test_writeLines_of_no_lines_gives_no_lines", () => {
    // Make a repo folder with a pool folder.
    const repoFolder = mkdtempSync(join(tmpdir(), "workFiles-"));
    mkdirSync(getPoolFolder(repoFolder), { recursive: true });
    const queuePath = getQueuePath(repoFolder, WorkType.Other);
    // An empty queue reads back as an empty list.
    writeLines(queuePath, []);
    expect(readLines(queuePath)).toEqual([]);
});

test("test_writeJobs_then_readJobs_gives_the_same_jobs", () => {
    // Make a repo folder with a pool folder.
    const repoFolder = mkdtempSync(join(tmpdir(), "workFiles-"));
    mkdirSync(getPoolFolder(repoFolder), { recursive: true });
    const jobs: Job[] = [{
        walkName: "walk1", chatName: "helper1",
        workType: WorkType.FileName,
        filePath: "/a.ts",
        lines: ["/a.ts: bad name"],
        heldPaths: ["/a.ts"],
        sentAtSeconds: 12,
        isReleased: false,
    }];
    // Write the jobs, then read them back.
    writeJobs(repoFolder, jobs);
    expect(readJobs(repoFolder)).toEqual(jobs);
});
