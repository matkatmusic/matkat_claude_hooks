// test-helpers
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import type { TestContext } from "node:test";
import { findBashWrittenDebtCheckedPaths } from "./debtFiles.ts";

// A one-process test run shares HOME with later test files, so each test restores HOME.
function registerHomeReset(testContext: TestContext): void {
    const homeBeforeTest = process.env.HOME;
    function resetHome(): void {
        if (homeBeforeTest === undefined)
            delete process.env.HOME;
        else
            process.env.HOME = homeBeforeTest;
    }
    testContext.after(resetHome);
}

// Makes a HOME folder with h.ts and a work folder with a.css, a.html, a.ts, b.ts.
export function createFixture(testContext: TestContext): { home: string; cwd: string } {
    registerHomeReset(testContext);
    const home = mkdtempSync(`${tmpdir()}/debt-files-home-`);
    process.env.HOME = home;
    const cwd = mkdtempSync(`${tmpdir()}/debt-files-cwd-`);
    for (const fileName of ["a.css", "a.html", "a.ts", "b.ts"])
        writeFileSync(join(cwd, fileName), "");
    writeFileSync(join(home, "h.ts"), "");
    return { home, cwd };
}

export function assertWrittenFiles(command: string, fileNames: string[]): void {
    const cwd = mkdtempSync(`${tmpdir()}/debt-files-writes-`);
    mkdirSync(join(cwd, "dir/sub"), { recursive: true });
    mkdirSync(join(cwd, "other"));
    for (const fileName of ["a.ts", "b.ts", "sd-card.ts", "dir/a.ts", "dir/b.ts", "dir/only.ts", "dir/sub/a.ts", "other/a.ts"])
        writeFileSync(join(cwd, fileName), "");
    const expectedPaths: string[] = [];
    for (const fileName of fileNames)
        expectedPaths.push(join(cwd, fileName));
    assert.deepEqual(findBashWrittenDebtCheckedPaths(command, cwd), expectedPaths);
}
