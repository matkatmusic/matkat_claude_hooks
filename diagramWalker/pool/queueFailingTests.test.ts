import { expect, test } from "bun:test";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { createStartedRepo } from "./sortDebtTestHelpers.ts";
import { getQueuePath, readJobs, readLines, writeJobs } from "./workFiles.ts";

test("test_queueFailingTests_queues_each_test_with_an_absolute_path_and_empties_the_jobs", () => {
    const repoFolder = createStartedRepo();
    writeJobs(repoFolder, [{ walkName: "w", chatName: "c", workType: WorkType.Other, filePath: "/a.ts", lines: [], heldPaths: [], sentAtSeconds: 0, isReleased: true }]);
    const failingTests = "a.test.ts: test_one\nsub/b.test.ts: test_two";
    const run = executeDebtCommand("pool/queueFailingTests.ts", [repoFolder, failingTests]);
    expect(run.status).toBe(0);
    expect(readLines(getQueuePath(repoFolder, WorkType.FailingTest))).toEqual([`${repoFolder}/a.test.ts: test_one`, `${repoFolder}/sub/b.test.ts: test_two`]);
    expect(readJobs(repoFolder)).toEqual([]);
});
