// test-helpers Runs the debt report with a debt order on a temp repo.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { setUpRepo } from "./debtRatchetTestHelpers.ts";
import { readDebtLog } from "./debtRatchetTestHelpersPart2.ts";

export function buildNameThenLongFunctionSource(): string {
    const bodyLines: string[] = [];
    for (let index = 0; index < 20; index++)
        bodyLines.push(`    total += ${index};`);
    return ["export function alpha(): number {", "    return 1;", "}", "export function getLong(): number {", "    let total = 0;", ...bodyLines, "    return total;", "}", ""].join("\n");
}

export function createRepoWithBadFile(source: string): string {
    const repo = setUpRepo("export function getValue(): number {\n    return 1;\n}\n");
    writeFileSync(`${repo}/bad_name.ts`, source);
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add bad file"], { cwd: repo });
    return repo;
}

function executeProgram(program: string, repo: string, programArguments: string[]) {
    return spawnSync("bun", [`${import.meta.dirname}/${program}`, ...programArguments], { cwd: repo, encoding: "utf8" });
}

export function executeOrderReport(repo: string, programArguments: string[]) {
    return executeProgram("debtRatchetReport.ts", repo, programArguments);
}

// Returns the messages of bad_name.ts and the isFileNameLayer field of the log.
export function readBadFileLog(repo: string, programArguments: string[]): { messages: string[]; isFileNameLayer?: boolean } {
    const run = executeOrderReport(repo, programArguments);
    assert.equal(run.status, 0, run.stderr);
    const { log } = readDebtLog(run.stdout.trim());
    const messages: string[] = [];
    for (const [path, detail] of Object.entries(log.details)) {
        const isBadFile = path.endsWith("/bad_name.ts");
        if (!isBadFile)
            continue;
        for (const entry of detail.eslintMessages ?? [])
            messages.push(entry.message);
    }
    return { messages, isFileNameLayer: (log as { isFileNameLayer?: boolean }).isFileNameLayer };
}

export function readFoundLogMessages(repo: string, programArguments: string[]): string {
    const run = executeProgram("../diagramWalker/findDebtLog.ts", repo, [repo, ...programArguments]);
    assert.equal(run.status, 0, run.stderr);
    return readFileSync(run.stdout.trim(), "utf8");
}
