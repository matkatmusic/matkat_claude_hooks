// test-helpers
// Walks debtRatchetRunCommands.mmd on small repos and hands back the picks of the agent.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildLongTypeScriptFileText } from "./applyCommandsTestHelpers.ts";
import { createGitFolder, executeWalker } from "./walkDiagramTestHelpers.ts";

export interface CommandsWalkRun {
    status: number | null;
    stdout: string;
    stderr: string;
}

export interface AgentValues {
    fileNamePicks: string | string[];
    functionNamePicks: string | string[];
}

// The walker starts in its own folder, so no run file lands in the repo that the walk repairs.
export function executeCommandsWalkStart(walkName: string, repo: string): CommandsWalkRun & { walkFolder: string } {
    const walkFolder = createGitFolder();
    const diagramPath = join(import.meta.dirname, "diagrams", "debtRatchetRunCommands.mmd");
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${repo}`], walkFolder);
    return { ...run, walkFolder };
}

// The agent finishes B_FIX_DEBT and hands back the two picks.
export function executeFixDebtNext(walkName: string, walkFolder: string, agentValues: AgentValues): CommandsWalkRun {
    return executeWalker(["next", walkName, "B_FIX_DEBT", `values=${JSON.stringify(agentValues)}`], walkFolder);
}

export function getEmptyAgentValues(): AgentValues {
    return { fileNamePicks: "[]", functionNamePicks: "[]" };
}

export function formatFileNamePicks(path: string, newStem: string): string {
    return JSON.stringify([{ path, newStem }]);
}

export function formatFunctionNamePicks(path: string, oldName: string, newName: string, line: number): string {
    return JSON.stringify([{ path, oldName, newName, line }]);
}

// A test file with one test that imports and calls one function. Each test name is unique in a repo.
export function buildTestFileText(testName: string, importedName: string, importPath: string): string {
    return `import { test } from "node:test";\nimport { ${importedName} } from "${importPath}";\n\ntest("${testName}", () => {\n    ${importedName}();\n});\n`;
}

export function buildFunctionFileText(functionName: string): string {
    return `export function ${functionName}(): number {\n    return 1;\n}\n`;
}

// One function of 200 lines: the file is too long, and the program cannot cut a function.
export function buildOneLongFunctionFileText(): string {
    const lines = ["export function getBig(): number {", "    let total = 0;"];
    for (let index = 0; index < 200; index++)
        lines.push(`    total += ${index};`);
    lines.push("    return total;", "}", "");
    return lines.join("\n");
}

export function buildImporterFileText(importedName: string, importPath: string): string {
    return `import { ${importedName} } from "${importPath}";\n\nexport function getTotal(): number {\n    return ${importedName}();\n}\n`;
}

// bad_name.ts has the bad file name, its test file and importer.ts use getThing.
export function getBadFileNameFiles(): Record<string, string> {
    return {
        "bad_name.ts": buildFunctionFileText("getThing"),
        "bad_name.test.ts": buildTestFileText("test_thing", "getThing", "./bad_name.ts"),
        "importer.ts": buildImporterFileText("getThing", "./bad_name.ts"),
        "importer.test.ts": buildTestFileText("test_total", "getTotal", "./importer.ts"),
        "package.json": '{"scripts":{"test":"true"}}\n',
    };
}

// bad_name.ts has the bad file name and the bad function name get_user_name.
export function getBadFileAndFunctionNameFiles(): Record<string, string> {
    return {
        "bad_name.ts": buildFunctionFileText("get_user_name"),
        "bad_name.test.ts": buildTestFileText("test_user_name", "get_user_name", "./bad_name.ts"),
        "importer.ts": buildImporterFileText("get_user_name", "./bad_name.ts"),
        "importer.test.ts": buildTestFileText("test_total", "getTotal", "./importer.ts"),
        "package.json": '{"scripts":{"test":"true"}}\n',
    };
}

// functions.ts has the bad function name get_user_name, and useFunctions.ts uses it. The file names are good.
export function getBadFunctionNameFiles(): Record<string, string> {
    return {
        "functions.ts": buildFunctionFileText("get_user_name"),
        "functions.test.ts": buildTestFileText("test_user_name", "get_user_name", "./functions.ts"),
        "useFunctions.ts": buildImporterFileText("get_user_name", "./functions.ts"),
        "useFunctions.test.ts": buildTestFileText("test_use_total", "getTotal", "./useFunctions.ts"),
        "package.json": '{"scripts":{"test":"true"}}\n',
    };
}

// a_b.py has the bad file name. test_a_b.py and importer.py use getThing.
export function getBadPythonFileNameFiles(): Record<string, string> {
    return {
        "a_b.py": "def getThing():\n    return 1\n",
        "test_a_b.py": "from a_b import getThing\n\n\ndef test_thing():\n    assert getThing() == 1\n",
        "importer.py": "from a_b import getThing\n\n\ndef getTotal():\n    return getThing()\n",
    };
}

// functions.py has the bad function name get_user_name. The file names are good.
export function getBadPythonFunctionNameFiles(): Record<string, string> {
    return {
        "functions.py": "def get_user_name():\n    return 1\n",
        "test_functions.py": "from functions import get_user_name\n\n\ndef test_user_name():\n    assert get_user_name() == 1\n",
        "useFunctions.py": "from functions import get_user_name\n\n\ndef getTotal():\n    return get_user_name()\n",
    };
}

// One item of each kind: a long file, a bad file name, and a bad function name. Each source file has a test file.
export function getOneItemOfEachKindFiles(): Record<string, string> {
    return {
        "longFile.ts": buildLongTypeScriptFileText(),
        "longFile.test.ts": buildTestFileText("test_long_value", "getValue1", "./longFile.ts"),
        "bad_name.ts": buildFunctionFileText("getThing"),
        "bad_name.test.ts": buildTestFileText("test_thing", "getThing", "./bad_name.ts"),
        "functions.ts": buildFunctionFileText("get_user_name"),
        "functions.test.ts": buildTestFileText("test_user_name", "get_user_name", "./functions.ts"),
        "package.json": '{"scripts":{"test":"true"}}\n',
    };
}

// One file with a bad name and its test file: a file pick clears all the debt.
export function getSingleBadFileNameFiles(): Record<string, string> {
    return {
        "bad_name.ts": buildFunctionFileText("getThing"),
        "bad_name.test.ts": buildTestFileText("test_thing", "getThing", "./bad_name.ts"),
        "package.json": '{"scripts":{"test":"true"}}\n',
    };
}

export function writeRepoTestFile(repo: string, fileName: string, testName: string, importedName: string, importPath: string): void {
    writeFileSync(join(repo, fileName), buildTestFileText(testName, importedName, importPath));
}

// Two files with bad names and no test files: the next stop still has debt after one good pick.
export function getTwoBadFileNameFiles(): Record<string, string> {
    return {
        "bad_name.ts": buildFunctionFileText("getThing"),
        "other_name.ts": buildFunctionFileText("getOther"),
        "package.json": '{"scripts":{"test":"true"}}\n',
    };
}
