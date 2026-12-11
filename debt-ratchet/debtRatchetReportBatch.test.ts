// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";
import { countLintStartsDuringReport } from "./debtRatchetReportBatchTestHelpers.ts";

test("test_report_starts_the_lint_program_twice_for_a_repo_with_many_files", () => {
    // Steps: a repo has a clean subject.ts, a test file, and 5 uncommitted .ts files.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    for (let i = 0; i < 5; i++)
        writeFileSync(`${repo}/extra${i}.ts`, "export function getValue(input: any): number {\n  return 1;\n}\n");
    // The report starts the lint program twice: one --fix run and one --format json run.
    assert.equal(countLintStartsDuringReport(repo), 2);
});
