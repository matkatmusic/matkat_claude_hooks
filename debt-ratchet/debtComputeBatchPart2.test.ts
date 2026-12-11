import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { test } from "node:test";

test("test_computeDebtForFiles_returns_undefined_for_a_file_outside_a_git_repo", async () => {
    // Steps: a folder that is not in a git repo holds one .ts file.
    const folder = mkdtempSync(`${tmpdir()}/not-a-repo-`);
    writeFileSync(`${folder}/subject.ts`, "export function getValue(): number {\n  return 1;\n}\n");
    // The batch function returns undefined for that file, like computeDebt does.
    const { computeDebtForFiles } = await import("./debtComputeBatchPart2.ts");
    assert.deepEqual(computeDebtForFiles([`${folder}/subject.ts`]), [undefined]);
});
