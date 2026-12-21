// test-helpers Walks debtRatchetRunNoRules.mmd (the draft after debtRatchetRunProgress.mmd) on small Python repos.
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { buildPythonSourceWithLongComments, buildPythonTestForFunction, writeRepoFile } from "./debtRatchetRunFreshStuckTestHelpers.ts";
import { createGitFolder, executeWalker } from "./walkDiagramTestHelpers.ts";

export function executeProgressWalkStart(walkName: string, repo: string): { status: number | null; stdout: string; stderr: string; walkFolder: string } {
    const walkFolder = createGitFolder();
    // const diagramPath = join(import.meta.dirname, "debtRatchetRunProgress.mmd");
    // const diagramPath = join(import.meta.dirname, "debtRatchetRunNoRules.mmd");
    const diagramPath = join(import.meta.dirname, "diagrams", "debtRatchetRunNoRules.mmd");
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${repo}`], walkFolder);
    return { ...run, walkFolder };
}

export function createRepoWithTwoSources(commentCountOfGetValue: number, commentCountOfGetOther: number): string {
    return createRepoWithFiles({
        "getValue.py": buildPythonSourceWithLongComments("getValue", commentCountOfGetValue),
        "test_getValue.py": buildPythonTestForFunction("getValue", "getValue"),
        "getOther.py": buildPythonSourceWithLongComments("getOther", commentCountOfGetOther),
        "test_getOther.py": buildPythonTestForFunction("getOther", "getOther"),
    });
}

export function writeTwoSources(repo: string, commentCountOfGetValue: number, commentCountOfGetOther: number): void {
    writeRepoFile(repo, "getValue.py", buildPythonSourceWithLongComments("getValue", commentCountOfGetValue));
    writeRepoFile(repo, "getOther.py", buildPythonSourceWithLongComments("getOther", commentCountOfGetOther));
}
