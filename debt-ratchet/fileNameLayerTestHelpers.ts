// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";

interface DebtLogDetail {
    eslintMessages: unknown[];
}

interface DebtLog {
    isFileNameLayer?: boolean;
    files: Record<string, number>;
    details: Record<string, DebtLogDetail>;
    total: number;
}

// "any" is one flagged line, and 2-space indentation is changed by eslint --fix.
export function getDebtSource(): string {
    return "export function getValue(input: any): number {\n  return 1;\n}\n";
}

export function setUpRepoWithFile(name: string): { repo: string; filePath: string } {
    const repo = setUpRepo(getDebtSource());
    writeFileSync(`${repo}/${name}`, getDebtSource());
    return { repo, filePath: realpathSync(`${repo}/${name}`) };
}

export function loadReportLog(repo: string, programArguments: string[] = []): DebtLog {
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchetReport.ts`, ...programArguments], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const logPath = run.stdout.match(/^Debt log written: (.+)$/m)![1];
    const log = JSON.parse(readFileSync(logPath, "utf8"));
    rmSync(logPath);
    return log;
}
