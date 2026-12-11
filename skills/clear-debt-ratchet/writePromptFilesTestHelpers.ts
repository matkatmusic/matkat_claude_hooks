// test-helpers
import { strict as assert } from "node:assert";
import { rmSync, writeFileSync } from "node:fs";
import { getLogPath, readFixJobs, runScript } from "./writeFixWorkflowTestHelper.ts";

// Writes a.ts with one debt message on each given line, runs the script, and returns the fix jobs.
export function readJobsOfDebtLines(repo: string, sourceText: string, debtLines: number[]): [string, string][] {
    writeFileSync(`${repo}/a.ts`, sourceText);
    const eslintMessages: { line: number; column: number; message: string }[] = [];
    for (const line of debtLines)
        eslintMessages.push({ line, column: 1, message: "No global variables: move the value into a function." });
    const detail = { eslintLines: debtLines, eslintMessages, longCommentLines: [], lineCount: 2, missingTest: false };
    const logPath = getLogPath(repo);
    writeFileSync(logPath, JSON.stringify({ files: { "a.ts": debtLines.length }, total: debtLines.length, details: { "a.ts": detail } }));
    const run = runScript(repo, ["1"]);
    rmSync(logPath);
    assert.equal(run.status, 0, run.stderr);
    return readFixJobs(JSON.parse(run.stdout).scriptPath);
}
