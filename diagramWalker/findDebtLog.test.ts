import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepoWithFiles, executeDebtCommand } from "./debtCommandsTestHelpers.ts";
import { listDebtItemLines } from "./listDebtItems.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

test("test_findDebtLog_reports_the_other_debt_when_each_bad_name_needs_attention", { timeout: 120000 }, () => {
    // A file with a bad name and a variable with no first value.
    const repo = createRepoWithFiles({ "bad_name.ts": "export function getValue(): number {\n    let value: number;\n    value = 1;\n    value = value + 1;\n    return value;\n}\n" });
    // Its name is on the needs attention list: no helper could fix it.
    executeDebtCommand("pool/attentionList.ts", ["start", repo]);
    executeDebtCommand("pool/attentionList.ts", ["add", repo, `${join(repo, "bad_name.ts")}: bad file name`]);
    const logPath = executeDebtCommand("findDebtLog.ts", [repo]).stdout.trim();
    // The log holds the other debt of the file too.
    const { log, maxFileLines } = readDebtLogFile(logPath);
    assert.ok(listDebtItemLines(log, maxFileLines).join("\n").includes("should be initialized on declaration"));
});
