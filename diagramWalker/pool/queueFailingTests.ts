#!/usr/bin/env bun
// Usage: bun queueFailingTests.ts <repoFolder> <failingTests>. Each line is "<test file>: <test name>".
import { resolve } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { readListLines } from "../readListLines.ts";
import { getQueuePath, writeJobs, writeLines } from "./workFiles.ts";

function main(): void {
    const [repoFolder, failingTests] = process.argv.slice(2);
    if (failingTests === undefined)
        throw new Error("Usage: bun queueFailingTests.ts <repoFolder> <failingTests>");
    const queueLines: string[] = [];
    for (const failingLine of readListLines(failingTests))
        queueLines.push(`${resolve(repoFolder)}/${failingLine}`);
    writeLines(getQueuePath(repoFolder, WorkType.FailingTest), queueLines);
    writeJobs(repoFolder, []);
}

if (import.meta.main)
    main();
