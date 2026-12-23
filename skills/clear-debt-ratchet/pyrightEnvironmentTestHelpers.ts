// test-helpers Temporary projects with a .venv, for the pyright environment tests.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executePythonChecks } from "./pythonChecks.ts";

export function createFolder(prefix: string): string {
    return realpathSync(mkdtempSync(`${tmpdir()}/${prefix}`));
}

// The package is in this .venv only, so no other Python of the machine has it.
export function createVirtualEnvironment(folder: string): void {
    execFileSync("python3", ["-m", "venv", "--without-pip", `${folder}/.venv`]);
    const [versionFolder] = readdirSync(`${folder}/.venv/lib`);
    const packageFolder = `${folder}/.venv/lib/${versionFolder}/site-packages/venvonlypackage`;
    mkdirSync(packageFolder);
    writeFileSync(`${packageFolder}/__init__.py`, "present = 1\n");
}

export async function listImportMessages(repo: string, moduleName: string): Promise<string[]> {
    writeFileSync(`${repo}/a.py`, `import ${moduleName}\n\nprint(${moduleName})\n`);
    const messages: string[] = [];
    for (const error of await executePythonChecks(repo, [`${repo}/a.py`], true))
        messages.push(error.message);
    return messages;
}
