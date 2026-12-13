// Asks the project's Python which test files it cannot run. No file of the project is run.
import { spawnSync } from "node:child_process";

export enum PythonFaultKind {
    Import = "import",
    Parameter = "parameter",
}

export interface PythonFault {
    path: string;
    line: number;
    kind: PythonFaultKind;
    name: string;
}

export interface CheckedPythonFile {
    path: string;
    source: string;
    checksParameters: boolean;
}

// python is a shell fragment, such as "uv run python": the same one that runs the tests.
export function listPythonFaults(python: string, folder: string, files: CheckedPythonFile[], projectNames: string[]): PythonFault[] {
    const command = `${python} -B "${import.meta.dirname}/listUnrunnableTests.py"`;
    const input = JSON.stringify({ files, projectNames });
    const run = spawnSync(command, { cwd: folder, input, shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (run.status !== 0)
        throw new Error(`${command} failed: ${run.stderr}`);
    return JSON.parse(run.stdout) as PythonFault[];
}

export function isPytestImportable(python: string, folder: string): boolean {
    const probe = { path: `${folder}/probe.py`, source: "import pytest\n", checksParameters: false };
    return listPythonFaults(python, folder, [probe], []).length === 0;
}
