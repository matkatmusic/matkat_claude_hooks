// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { executeReport, setUpRepo } from "./debtRatchetTestHelpers.ts";
import { readDebtLog } from "./debtRatchetTestHelpersPart2.ts";

export function addSubmoduleToRepo(repo: string): void {
    const subRepo = setUpRepo("export function getValue(input: any): number {\n  return 1;\n}\n");
    const add = spawnSync("git", ["-c", "protocol.file.allow=always", "submodule", "add", subRepo, "sub"], { cwd: repo, encoding: "utf8" });
    assert.equal(add.status, 0, add.stderr);
    spawnSync("git", ["commit", "-m", "add submodule"], { cwd: repo });
}

export function setUpRepoWithCleanFiles(extraFileCount: number): string {
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    for (let i = 0; i < extraFileCount; i++) {
        writeFileSync(`${repo}/extra${i}.ts`, `export function getExtra${i}(): number {\n  return ${i};\n}\n`);
        writeFileSync(`${repo}/extra${i}.test.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    }
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add extra files"], { cwd: repo });
    return repo;
}

export function buildMisnamedExportsSource(): string {
    return [
        "export function alpha(): number {\n  return 1;\n}",
        "export const bravo = (): number => 2;",
        "export const charlie = function (): number {\n  return 3;\n};",
        "export async function delta(): Promise<number> {\n  return 4;\n}",
        "export default function echo(): number {\n  return 5;\n}",
        "function foxtrot(): number {\n  return 6;\n}",
        "export { foxtrot };",
        "function golf(): number {\n  return 7;\n}",
        "export const getSeven = golf;",
        "",
    ].join("\n");
}

export function measureReportMilliseconds(repo: string): number {
    const startTime = Date.now();
    const output = executeReport(repo);
    const elapsed = Date.now() - startTime;
    rmSync(readDebtLog(output).logPath);
    return elapsed;
}
