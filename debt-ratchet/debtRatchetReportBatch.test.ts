// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";

function countLintStartsDuringReport(repo: string): number {
    const countStartPreload = 'require("node:fs").appendFileSync(process.env.LINT_START_COUNT_FILE, "x\\n");\n';
    const countDir = mkdtempSync(`${tmpdir()}/lint-start-count-`);
    const preloadPath = `${countDir}/countStart.cjs`;
    const countPath = `${countDir}/starts.log`;
    writeFileSync(preloadPath, countStartPreload);
    writeFileSync(countPath, "");
    const env = { ...process.env, NODE_OPTIONS: `--require ${preloadPath}`, LINT_START_COUNT_FILE: countPath };
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchetReport.ts`], { cwd: repo, encoding: "utf8", env });
    assert.equal(run.status, 0, run.stderr);
    const startCount = readFileSync(countPath, "utf8").split("\n").length - 1;
    rmSync(countDir, { recursive: true });
    return startCount;
}

function assertReportStartsLintProgramTwiceForRepoWithManyFiles(): void {
    // Steps: a repo has a clean subject.ts, a test file, and 5 uncommitted .ts files.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    for (let i = 0; i < 5; i++)
        writeFileSync(`${repo}/extra${i}.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
    // The report starts the lint program twice: one --fix run and one --format json run.
    assert.equal(countLintStartsDuringReport(repo), 2);
}
test("test_report_starts_the_lint_program_twice_for_a_repo_with_many_files", assertReportStartsLintProgramTwiceForRepoWithManyFiles);
