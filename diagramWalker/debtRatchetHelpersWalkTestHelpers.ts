// test-helpers Walks debtRatchetRunHelpers.mmd on small repos. The agent hands back the picks at B_FIX_DEBT.
import { join } from "node:path";
import { buildOneLongFunctionFileText, buildTestFileText, type CommandsWalkRun } from "./debtRatchetCommandsWalkTestHelpers.ts";
import { createGitFolder, executeWalker } from "./walkDiagramTestHelpers.ts";

// The walker starts in its own folder, so no run file lands in the repo that the walk repairs.
export function executeHelpersWalkStart(walkName: string, repo: string, helperCount: number): CommandsWalkRun & { walkFolder: string } {
    const walkFolder = createGitFolder();
    const diagramPath = join(import.meta.dirname, "diagrams", "debtRatchetRunHelpers.mmd");
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${repo}`, `helperCount=${helperCount}`], walkFolder);
    return { ...run, walkFolder };
}

export function listGroupLines(stopText: string): string[] {
    const groupLines: string[] = [];
    for (const line of stopText.split("\n")) {
        const isGroupLine = /^Group \d+:/.test(line);
        if (isGroupLine)
            groupLines.push(line);
    }
    return groupLines;
}

// One function of 200 lines with its test file: the debt is a long file that no program can cut, and no prompt file is written.
export function getLongFunctionFileWithTestFile(): Record<string, string> {
    return {
        "big.ts": buildOneLongFunctionFileText(),
        "big.test.ts": buildTestFileText("test_big", "getBig", "./big.ts"),
        "package.json": '{"scripts":{"test":"true"}}\n',
    };
}

// Two files with no test files: each file gets its own prompt file.
export function getTwoFilesWithNoTestFiles(): Record<string, string> {
    return {
        "firstFile.ts": "export function getFirst(): number {\n    return 1;\n}\n",
        "secondFile.ts": "export function getSecond(): number {\n    return 2;\n}\n",
        "package.json": '{"scripts":{"test":"true"}}\n',
    };
}
