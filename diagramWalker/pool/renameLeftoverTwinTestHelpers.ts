// test-helpers Builds a pool repo whose attention list holds one line of a shared old name.
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { addFreedLeftovers, addRenameLeftovers } from "./releaseWork.ts";
import { buildLeftoverLine, createEmptyPoolRepo, readAttention, readLeftoverQueue } from "./renameLeftoverTestHelpers.ts";

export function getUseLine(): string {
    return "code = \"a.get_x()\"";
}

export function buildTwinLine(filePath: string): string {
    return `${filePath}: Another function still has the old name \`get_x\` (new: \`getX\`). Line 1: ${getUseLine()}`;
}

export function createTwinRepo(files: Record<string, string>): string {
    const repo = createEmptyPoolRepo({ "use.py": `${getUseLine()}\n` });
    for (const [name, text] of Object.entries(files)) {
        mkdirSync(dirname(join(repo, name)), { recursive: true });
        writeFileSync(join(repo, name), text);
    }
    addRenameLeftovers(repo, [buildTwinLine(join(repo, "use.py"))]);
    return repo;
}

export function assertStillWaits(repo: string): void {
    addFreedLeftovers(repo);
    assert.equal(readAttention(repo).length, 1);
    assert.deepEqual(readLeftoverQueue(repo), []);
}

export function assertQueued(repo: string): void {
    addFreedLeftovers(repo);
    assert.deepEqual(readAttention(repo), []);
    assert.deepEqual(readLeftoverQueue(repo), [buildLeftoverLine(join(repo, "use.py"), 1, getUseLine())]);
}
