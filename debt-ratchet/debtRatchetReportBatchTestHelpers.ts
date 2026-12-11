// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function countLintStartsDuringReport(repo: string): number {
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
