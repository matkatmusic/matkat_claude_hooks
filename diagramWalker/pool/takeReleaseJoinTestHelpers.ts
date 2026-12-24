// test-helpers

// Four function name jobs that are open at once, then released one at a time.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getPoolFolder, writeLines } from "./workFiles.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { executeRelease } from "./releaseWorkTestHelpers.ts";
import { popNextWork } from "./takeWork.ts";
import { addDebtLine, addRepoFile, createQueuedRepo, type QueuedRepo } from "./takeWorkTestHelpers.ts";

function countRenamedFiles(paths: string[]): number {
    let renamedCount = 0;
    for (const path of paths) {
        const hasRename = readFileSync(path, "utf8").includes("function getValue");
        if (hasRename)
            renamedCount++;
    }
    return renamedCount;
}

function addFourNameFiles(queued: QueuedRepo): string[] {
    const paths: string[] = [];
    for (const walk of [0, 1, 2, 3]) {
        paths.push(addRepoFile(queued, `file${walk}.ts`, `export function get_value${walk}(): number {\n    return ${walk};\n}\n`));
        addDebtLine(queued, WorkType.FunctionName, paths[walk]);
    }
    return paths;
}

// No pick is applied and no longFunction job starts before the last release.
function executeEachNameRelease(queued: QueuedRepo, paths: string[]): void {
    for (const walk of [0, 1, 2, 3]) {
        assert.equal(countRenamedFiles(paths), 0);
        assert.equal(popNextWork(queued.repo, "walk4", "chat4", WorkType.LongFunction), undefined);
        const pick = { path: paths[walk], oldName: `get_value${walk}`, newName: `getValue${walk}`, line: 1 };
        executeRelease(queued.repo, [JSON.stringify([pick]), "[]", "none"], `walk${walk}`);
    }
}

export function assertNamePicksApplyAfterLastRelease(): void {
    const queued = createQueuedRepo();
    addRepoFile(queued, ".gitignore", ".claude_hooks/\n");
    const paths = addFourNameFiles(queued);
    const longPath = addRepoFile(queued, "long.ts", "export const one = 1;\n");
    addDebtLine(queued, WorkType.LongFunction, longPath);
    // every real run starts the attention list before its first job
    writeLines(join(getPoolFolder(queued.repo), "needsAttention.txt"), []);
    // Step 1: four name jobs are open at once.
    for (const walk of [0, 1, 2, 3])
        assert.equal(popNextWork(queued.repo, `walk${walk}`, `chat${walk}`, WorkType.FunctionName)?.filePath, paths[walk]);
    // Step 2: release them one at a time.
    executeEachNameRelease(queued, paths);
    // Step 3: every pick is applied, and then the longFunction line starts.
    assert.equal(countRenamedFiles(paths), 4);
    assert.equal(popNextWork(queued.repo, "walk4", "chat4", WorkType.LongFunction)?.filePath, longPath);
}
