// test-helpers
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { tmpdir } from "node:os";
import { createRepo } from "./renameDebtTestHelper.ts";

export interface FunctionNamePick {
    path: string;
    oldName: string;
    newName: string;
    line?: number;
}

export interface RefusedFunctionNamePick extends FunctionNamePick {
    refusal: string;
}

export interface FunctionNamePicksOutput {
    changedFiles: number;
    leftoverLines: string[];
    refused: RefusedFunctionNamePick[];
}

// The program runs in a folder that is not the repo: the first argument names the repo.
export function executeFunctionPicksWithArguments(programArguments: string[], cwd: string): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/applyFunctionNamePicks.ts`, ...programArguments], { cwd, encoding: "utf8" });
}

export function executeFunctionPicksText(repo: string, argumentText: string): SpawnSyncReturns<string> {
    // return spawnSync("bun", [`${import.meta.dirname}/applyFunctionNamePicks.ts`, argumentText], { cwd: repo, encoding: "utf8" });
    return executeFunctionPicksWithArguments([repo, argumentText], tmpdir());
}

export function executeFunctionPicks(repo: string, picks: unknown[]): SpawnSyncReturns<string> {
    return executeFunctionPicksText(repo, JSON.stringify(picks));
}

export function readFunctionPicksOutput(run: SpawnSyncReturns<string>): FunctionNamePicksOutput {
    return JSON.parse(run.stdout);
}

// a.ts has two exported functions, a function that is not exported, and a class with a method. b.ts uses getValue.
export function getFixtureFiles(): Record<string, string> {
    return {
        "a.ts": "export function getValue(): number {\n    return 1;\n}\nexport function getOther(): number {\n    return 2;\n}\nfunction getHidden(): number {\n    return 3;\n}\nexport class Box {\n    openLid(): number {\n        return 4;\n    }\n}\n",
        "b.ts": `import { getValue } from "./a.ts";\nexport function getTotal(): number {\n    return getValue();\n}\nconsole.log("getValue failed");\n`,
    };
}

export function createFixtureRepo(): string {
    return createRepo(getFixtureFiles());
}
