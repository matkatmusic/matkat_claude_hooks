// test-helpers
// Runs the file split command and the pick command of the walker from the diagrams folder, as the walker does.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRepo } from "../skills/clear-debt-ratchet/renameDebtTestHelper.ts";
import { listRepoFiles } from "../skills/clear-debt-ratchet/repoFiles.ts";
import { formatFunctions } from "../skills/clear-debt-ratchet/splitTestHelper.ts";

interface CommandRun {
    status: number | null;
    stdout: string;
    stderr: string;
}

export interface SplitCommandOutput {
    newFiles: string[];
    leftFiles: string[];
}

interface RefusedPick {
    path: string;
    refusal: string;
}

export interface NamePicksOutput {
    functionChangedFiles: number;
    renamedFiles: number;
    leftoverLines: string[];
    oldPythonStems: string[];
    refusedFunctionPicks: RefusedPick[];
    refusedFileNamePicks: RefusedPick[];
}

// a_b.ts has the function get_user_name. a_b.test.ts and importer.ts use it.
export function getTypeScriptPickFiles(): Record<string, string> {
    return {
        "a_b.ts": "export function get_user_name(): number {\n    return 1;\n}\n",
        "a_b.test.ts": 'import { get_user_name } from "./a_b.ts";\n\nget_user_name();\n',
        "importer.ts": 'import { get_user_name } from "./a_b.ts";\n\nexport function getTotal(): number {\n    return get_user_name();\n}\n',
    };
}

export function getPythonPickFiles(): Record<string, string> {
    return {
        "a_b.py": "def get_user_name():\n    return 1\n",
        "test_a_b.py": "from a_b import get_user_name\n\n\ndef test_value():\n    assert get_user_name() == 1\n",
        "importer.py": "from a_b import get_user_name\n\n\ndef getTotal():\n    return get_user_name()\n",
    };
}

export function listRefusedPaths(refusedPicks: RefusedPick[]): string[] {
    const paths: string[] = [];
    for (const refusedPick of refusedPicks)
        paths.push(refusedPick.path);
    return paths;
}

export function buildFunctionPick(repo: string, fileName: string, newName: string): Record<string, string | number> {
    return { path: join(repo, fileName), oldName: "get_user_name", newName, line: 1 };
}

export function buildFilePick(repo: string, fileName: string, newStem: string): Record<string, string> {
    return { path: join(repo, fileName), newStem };
}

export function createRepoAfterSplit(): string {
    const repo = createRepo({ "a.ts": buildLongTypeScriptFileText() });
    readCommandOutput<SplitCommandOutput>(executeCommandFromDiagramsFolder("applyFileSplit.ts", [repo, join(repo, "a.ts")]));
    return repo;
}

// A list of picks is one JSON text, as the walker passes it. A text is passed as it is.
export function executeNamePicks(repo: string, functionPicks: unknown[] | string, filePicks: unknown[] | string): CommandRun {
    const functionPicksText = typeof functionPicks === "string" ? functionPicks : JSON.stringify(functionPicks);
    const filePicksText = typeof filePicks === "string" ? filePicks : JSON.stringify(filePicks);
    return executeCommandFromDiagramsFolder("applyNamePicks.ts", [repo, functionPicksText, filePicksText]);
}

export function executeCommandFromDiagramsFolder(commandName: string, commandArguments: string[]): CommandRun {
    const run = spawnSync("bun", [join(import.meta.dirname, commandName), ...commandArguments], { cwd: join(import.meta.dirname, "diagrams"), encoding: "utf8" });
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

export function readCommandOutput<OutputShape>(run: CommandRun): OutputShape {
    if (run.status !== 0)
        throw new Error(run.stderr);
    return JSON.parse(run.stdout);
}

// Four functions of 60 lines with a blank line between them: longer than the line limit, and the program can cut it.
export function buildLongTypeScriptFileText(): string {
    return formatFunctions(4, 60);
}

export function buildLongPythonFileText(): string {
    const functionTexts: string[] = [];
    for (let index = 1; index <= 4; index++) {
        const lines = [`def getValue${index}():`];
        for (let lineIndex = 0; lineIndex < 57; lineIndex++)
            lines.push(`    # line ${lineIndex}`);
        lines.push("    return 1");
        functionTexts.push(lines.join("\n"));
    }
    return functionTexts.join("\n\n\n") + "\n";
}

export function readRepoFileText(repo: string, path: string): string {
    return readFileSync(join(repo, path), "utf8");
}

// The file names of the repo, relative to the repo, in sorted order.
export function listRepoFileNames(repo: string): string[] {
    const fileNames: string[] = [];
    for (const filePath of listRepoFiles(repo))
        fileNames.push(filePath.slice(repo.length + 1));
    return fileNames.sort();
}
