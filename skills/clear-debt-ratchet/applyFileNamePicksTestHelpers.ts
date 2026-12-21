// test-helpers
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { readdirSync } from "node:fs";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";

export function executePicks(repo: string, picks: { path: string; newStem: string }[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/applyFileNamePicks.ts`, JSON.stringify(picks)], { cwd: repo, encoding: "utf8" });
}

// The refusal shows its example as "<refused stem> -> <correct stem>".
export function readExampleStem(refusalText: string): string {
    const exampleMatch = refusalText.match(/ -> (\w+)\./);
    return exampleMatch![1];
}

export function listFileNames(repo: string): string[] {
    const fileNames: string[] = [];
    for (const name of readdirSync(repo)) {
        const isTypeScriptFile = name.endsWith(".ts");
        if (isTypeScriptFile)
            fileNames.push(name);
    }
    return fileNames.sort();
}

export function createClashingRepo(): string {
    const files = { "a_b.ts": getSourceText(), "a_b.test.ts": getSourceText(), "a-b.ts": getSourceText(), "importer.ts": `import "./a_b.ts";\n` };
    return createRepo(files);
}
