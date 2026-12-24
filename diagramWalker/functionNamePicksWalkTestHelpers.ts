// test-helpers
// Walks debtRatchetRunFixTestsNoRules.mmd on a small repo whose test script always passes.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { createGitFolder, executeWalker } from "./walkDiagramTestHelpers.ts";

export interface WalkRun {
    status: number | null;
    stdout: string;
    stderr: string;
}

export interface FunctionNamePickText {
    path: string;
    oldName: string;
    newName: string;
    line: number;
}

// a.ts exports getValue and getOther, b.ts uses getValue and has the name in a string.
export function getFunctionPicksFiles(): Record<string, string> {
    return {
        "package.json": '{"scripts":{"test":"true"}}\n',
        "a.ts": "export function getValue(): number {\n    return 1;\n}\nexport function getOther(): number {\n    return 2;\n}\n",
        "b.ts": 'import { getValue } from "./a.ts";\n\nexport function getTotal(): number {\n    return getValue();\n}\nconsole.log("getValue failed");\n',
    };
}

export function createFunctionPicksRepo(): string {
    return createRepoWithFiles(getFunctionPicksFiles());
}

// The test script fails with a new test name on each run, so the walk does not stop at "the same failing tests".
export function createFailingTestsRepo(): string {
    const failingScript = "n=$(cat n 2>/dev/null || echo 0); echo $((n+1)) > n; echo 'a.test.ts:'; echo \"(fail) t$n [1ms]\"; exit 1";
    return createRepoWithFiles({ ...getFunctionPicksFiles(), "package.json": `${JSON.stringify({ scripts: { test: failingScript } })}\n` });
}

export function readRepoFileText(repo: string, fileName: string): string {
    return readFileSync(join(repo, fileName), "utf8");
}

// The walker starts in its own folder, so no run file lands in the repo that the walk repairs.
export function executeFixTestsWalkStart(walkName: string, repo: string): WalkRun & { walkFolder: string } {
    const walkFolder = createGitFolder();
    const diagramPath = join(import.meta.dirname, "diagrams", "debtRatchetRunFixTestsNoRules.mmd");
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${repo}`, "failingTests=a.test.ts: test_value"], walkFolder);
    return { ...run, walkFolder };
}

// The agent hands back the value of functionNamePicks: one text, a list of texts, or any other JSON value.
export function executeFixCodeNext(walkName: string, walkFolder: string, functionNamePicksValue: unknown): WalkRun {
    // const valuesText = JSON.stringify({ functionNamePicks: functionNamePicksText });
    const valuesText = JSON.stringify({ functionNamePicks: functionNamePicksValue });
    return executeWalker(["next", walkName, "B_FIX_CODE", `values=${valuesText}`], walkFolder);
}

export function formatPicksText(picks: FunctionNamePickText[]): string {
    return JSON.stringify(picks);
}
