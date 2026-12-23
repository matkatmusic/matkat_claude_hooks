#!/usr/bin/env bun
// Usage: bun markQueuedType.ts <repoFolder> <type>... Prints "none" when all these queues are empty.
import type { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { getQueuePath, readLines } from "./workFiles.ts";

function main(): void {
    const [repoFolder, ...workTypes] = process.argv.slice(2);
    if (workTypes.length === 0)
        throw new Error("Usage: bun markQueuedType.ts <repoFolder> <type>...");
    for (const workType of workTypes) {
        // a wrong type name has no queue file, so the read throws
        const hasQueuedLines = readLines(getQueuePath(repoFolder, workType as WorkType)).length > 0;
        if (hasQueuedLines)
            return;
    }
    console.log("none");
}

if (import.meta.main)
    main();
