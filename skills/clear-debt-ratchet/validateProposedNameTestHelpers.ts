// test-helpers Runs validateProposedName.ts on a test repo.
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { computeDebt } from "../../debt-ratchet/debtCompute.ts";
import { createRepo } from "./renameDebtTestHelper.ts";

export function getOtherFunctionSource(): string {
    return "export function readValue(): number {\n    return 2;\n}\n";
}

function formatDefinition(fileName: string, name: string): string {
    if (fileName.endsWith(".py"))
        return `def ${name}():\n    return 1\n`;
    return `export function ${name}(): number {\n    return 1;\n}\n`;
}

// The debt rule reads one file that defines each name.
export function listNamesTheDebtRuleFlags(fileName: string, names: string[]): string[] {
    const definitions: string[] = [];
    for (const name of names)
        definitions.push(formatDefinition(fileName, name));
    const repo = createRepo({ [fileName]: definitions.join("\n\n") });
    return computeDebt(join(repo, fileName), false)!.misnamedFunctionNames!;
}

export function listNamesTheCheckRefuses(fileName: string, names: string[]): string[] {
    const repo = createRepo({ [fileName]: formatDefinition(fileName, "valueOf") });
    const refusedNames: string[] = [];
    for (const name of names) {
        const answer = executeNameCheck(repo, [fileName, "valueOf", name, "1"]);
        if (answer !== "ok")
            refusedNames.push(name);
    }
    return refusedNames;
}

export function executeNameCheckRun(repo: string, checkArguments: string[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/validateProposedName.ts`, repo, ...checkArguments], { cwd: tmpdir(), encoding: "utf8" });
}

export function executeNameCheck(repo: string, checkArguments: string[]): string {
    const run = executeNameCheckRun(repo, checkArguments);
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
}
