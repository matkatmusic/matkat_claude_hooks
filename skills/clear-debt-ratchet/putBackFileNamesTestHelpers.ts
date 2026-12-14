// test-helpers
/* Out of use: S_TURN_OFF_OLD.
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { addPutBackFiles } from "./lapState.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { createRepo, executeReportThenRename, getSourceText } from "./renameDebtTestHelper.ts";

export interface PutBackRun {
    repo: string;
    run: SpawnSyncReturns<string>;
}

// A comment with this many words is one item of debt.
export function getLongCommentText(): string {
    return "// this comment line has far too many words in it so that the debt scan has to count it as one item of debt\n" + getSourceText();
}

// A repo with the given files, where the test guard put back some of them.
function createPutBackRepo(fileNames: string[], putBackNames: string[], otherFiles: Record<string, string>): string {
    const files: Record<string, string> = { ...otherFiles };
    for (const fileName of fileNames)
        files[fileName] = getSourceText();
    const repo = createRepo(files);
    const putBackPaths: string[] = [];
    for (const putBackName of putBackNames)
        putBackPaths.push(`${repo}/${putBackName}`);
    addPutBackFiles(repo, putBackPaths);
    return repo;
}

export function renameWithPutBackFiles(fileNames: string[], putBackNames: string[]): PutBackRun {
    const repo = createPutBackRepo(fileNames, putBackNames, {});
    return { repo, run: executeReportThenRename(repo) };
}

export function executeStartLap(fileNames: string[], putBackNames: string[], otherFiles: Record<string, string> = {}, phaseWords: string[] = []): PutBackRun {
    const repo = createPutBackRepo(fileNames, putBackNames, otherFiles);
    const run = spawnSync("bun", [`${import.meta.dirname}/startLap.ts`, "2", "1", ...phaseWords], { cwd: repo, encoding: "utf8" });
    rmSync(readDebtPaths(repo).logPath, { force: true });
    return { repo, run };
}

export function listExistingNames(repo: string): string[] {
    const names: string[] = [];
    for (const name of readdirSync(repo)) {
        const isTypeScriptFile = name.endsWith(".ts");
        if (isTypeScriptFile)
            names.push(name);
    }
    return names.sort();
}

// The names of the files that a "left for you" line of the output starts with.
export function listLeftNames(repo: string, stdout: string): string[] {
    const prefix = `left for you: ${repo}/`;
    const names: string[] = [];
    for (const line of stdout.split("\n")) {
        const isLeftLine = line.startsWith(prefix);
        if (isLeftLine)
            names.push(line.slice(prefix.length).split(":")[0]);
    }
    return names.sort();
}
*/
