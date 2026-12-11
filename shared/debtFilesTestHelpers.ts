// test-helpers
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { findBashWrittenDebtCheckedPaths } from "./debtFiles.ts";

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
