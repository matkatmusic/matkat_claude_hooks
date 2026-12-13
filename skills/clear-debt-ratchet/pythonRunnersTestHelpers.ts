// test-helpers Temp Python projects with a fake interpreter, so a test does not depend on the modules of this computer.
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { createDetail } from "./buildFixPromptTestHelpers.ts";
import { createEndAnswers } from "./clearDebtLoop.workflowTestHelpers.ts";
import { createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";
import { writePromptFiles } from "./writePromptFiles.ts";

export function readPromptOfPythonFile(repo: string): string {
    const detail = createDetail({ missingTest: true });
    const log = { files: { "a.py": 1 }, total: 1, details: { "a.py": detail } };
    return readFileSync(writePromptFiles(repo, log, ["a.py"])[0][1], "utf8");
}

export async function readSplitPrompt(path: string): Promise<string> {
    const answers = createEndAnswers(createLap("split", { splitFiles: [path], maxFileLines: 150, pythonRunnerLines: ["RUNNER-LINE"] }));
    answers["program:splitLongFiles"] = [{ leftFiles: [path] }];
    const run = await executeLoopWorkflow(answers);
    return run.promptsByLabel[`split:${path}`];
}

export function writeProjectFile(folder: string, path: string, text: string): void {
    const filePath = join(folder, path);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, text);
}

export function createRepo(files: Record<string, string>): string {
    const repo = mkdtempSync(`${tmpdir()}/python-runner-`);
    for (const [path, text] of Object.entries(files))
        writeProjectFile(repo, path, text);
    spawnSync("git", ["init", "-q"], { cwd: repo });
    // git gives real paths, and /tmp is a link on macOS.
    return realpathSync(repo);
}

function writeExecutable(filePath: string, text: string): void {
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, text);
    chmodSync(filePath, 0o755);
}

// -S leaves out the installed packages, so pytest is there only when the fake writes it.
function formatInterpreter(fakeModules: string): string {
    return `#!/bin/sh\nPYTHONPATH="${fakeModules}" exec python3 -S "$@"\n`;
}

export function addVirtualEnvironment(folder: string, hasPytest: boolean): void {
    const fakeModules = `${folder}/.venv/fake`;
    mkdirSync(fakeModules, { recursive: true });
    if (hasPytest)
        writeFileSync(`${fakeModules}/pytest.py`, "");
    writeExecutable(`${folder}/.venv/bin/python`, formatInterpreter(fakeModules));
}

// A fake uv or poetry: "<name> run python" runs an interpreter that has pytest.
export function createFakeToolFolder(name: string): string {
    const folder = mkdtempSync(`${tmpdir()}/python-tool-`);
    writeProjectFile(folder, "fake/pytest.py", "");
    writeExecutable(`${folder}/${name}`, `#!/bin/sh\nshift 2\nPYTHONPATH="${folder}/fake" exec python3 -S "$@"\n`);
    return folder;
}
