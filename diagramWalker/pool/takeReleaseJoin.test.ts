import { test } from "bun:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { executeRelease } from "./releaseWorkTestHelpers.ts";
import { popNextWork } from "./takeWork.ts";
import { addDebtLine, addRepoFile, createQueuedRepo } from "./takeWorkTestHelpers.ts";

function countRenamedFiles(paths: string[]): number {
    let renamedCount = 0;
    for (const path of paths) {
        if (readFileSync(path, "utf8").includes("function getValue"))
            renamedCount++;
    }
    return renamedCount;
}

test("test_four_functionName_picks_are_applied_after_the_last_release", () => {
    const queued = createQueuedRepo();
    addRepoFile(queued, ".gitignore", ".claude_hooks/\n");
    const walks = [0, 1, 2, 3];
    const paths: string[] = [];
    for (const walk of walks) {
        paths.push(addRepoFile(queued, `file${walk}.ts`, `export function get_value${walk}(): number {\n    return ${walk};\n}\n`));
        addDebtLine(queued, WorkType.FunctionName, paths[walk]);
    }
    const longPath = addRepoFile(queued, "long.ts", "export const one = 1;\n");
    addDebtLine(queued, WorkType.LongFunction, longPath);
    // Step 1: four name jobs are open at once.
    for (const walk of walks)
        assert.equal(popNextWork(queued.repo, `walk${walk}`, `chat${walk}`, WorkType.FunctionName)?.filePath, paths[walk]);
    // Step 2: no pick is applied and no longFunction job starts before the last release.
    for (const walk of walks) {
        assert.equal(countRenamedFiles(paths), 0);
        assert.equal(popNextWork(queued.repo, "walk4", "chat4", WorkType.LongFunction), undefined);
        const pick = { path: paths[walk], oldName: `get_value${walk}`, newName: `getValue${walk}` };
        executeRelease(queued.repo, [JSON.stringify([pick]), "[]", "none"], `walk${walk}`);
    }
    // Step 3: every pick is applied, and then the longFunction line starts.
    assert.equal(countRenamedFiles(paths), 4);
    assert.equal(popNextWork(queued.repo, "walk4", "chat4", WorkType.LongFunction)?.filePath, longPath);
}, 120000);
