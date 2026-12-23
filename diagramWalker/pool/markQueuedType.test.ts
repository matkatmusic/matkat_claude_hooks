import { expect, test } from "bun:test";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { sortDebtIntoQueues } from "./sortDebt.ts";
import { buildLogOfFile, createStartedRepo } from "./sortDebtTestHelpers.ts";

test("test_markQueuedType_prints_none_when_all_the_named_queues_are_empty", () => {
    const repoFolder = createStartedRepo();
    sortDebtIntoQueues(repoFolder, { files: {}, total: 0, details: {} }, 10);
    const run = executeDebtCommand("pool/markQueuedType.ts", [repoFolder, "fileName", "longFile"]);
    expect([run.status, run.stdout]).toEqual([0, "none\n"]);
});

test("test_markQueuedType_prints_nothing_when_one_named_queue_has_a_line", () => {
    const repoFolder = createStartedRepo();
    sortDebtIntoQueues(repoFolder, buildLogOfFile("/a.ts", [], 20, false), 10);
    const run = executeDebtCommand("pool/markQueuedType.ts", [repoFolder, "fileName", "longFile"]);
    expect([run.status, run.stdout]).toEqual([0, ""]);
});
