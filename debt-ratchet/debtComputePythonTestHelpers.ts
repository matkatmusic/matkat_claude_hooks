// test-helpers
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function createPythonRepo(files: Record<string, string>): string {
    const folder = realpathSync(mkdtempSync(join(tmpdir(), "python-debt-")));
    spawnSync("git", ["init"], { cwd: folder });
    for (const [fileName, text] of Object.entries(files))
        writeFileSync(join(folder, fileName), text);
    return folder;
}

export function copyCheckerFiles(folder: string): string[] {
    const copiedPaths: string[] = [];
    for (const fileName of readdirSync(import.meta.dirname)) {
        const isPythonFile = fileName.endsWith(".py");
        if (!isPythonFile)
            continue;
        copyFileSync(join(import.meta.dirname, fileName), join(folder, fileName));
        copiedPaths.push(join(folder, fileName));
    }
    copyFileSync(join(import.meta.dirname, "ruff.toml"), join(folder, "ruff.toml"));
    return copiedPaths;
}
