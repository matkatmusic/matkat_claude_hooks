// reflowComments joins wrapped prose, skips commented-out code. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyReflowToFile } from "./reflowComments.ts";

test("markdown files are skipped", () => {
    assert.deepEqual(applyReflowToFile("path.md"), []);
});

test("an active tackle-tasks worktree is skipped", () => {
    const wrapped = [
        "// Nothing to say unless one of those files still has unstaged work. A porcelain",
        "// line's second column is the worktree status: space means staged-and-clean,",
        '// anything else (including "??") means the user still has staging to do.',
        "// Paths outside a git repo throw and count as clean — nothing to stage there.",
    ].join("\n");
    const worktree = join(mkdtempSync(join(tmpdir(), "reflow-")), "task-1");
    mkdirSync(worktree);
    const file = join(worktree, "a.ts");
    writeFileSync(file, wrapped);
    writeFileSync(`${worktree}.lease`, JSON.stringify({ pid: 1, runId: "x" }));
    assert.deepEqual(applyReflowToFile(file), []);
    assert.equal(readFileSync(file, "utf8"), wrapped);
});
