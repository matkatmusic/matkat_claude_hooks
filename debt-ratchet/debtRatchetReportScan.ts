import { spawnSync } from "node:child_process";
// import { existsSync, realpathSync } from "node:fs";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { readRealPathIfPresent } from "../skills/clear-debt-ratchet/listedFiles.ts";
import { filterUniqueDebtCheckedFiles } from "../shared/debtFiles.ts";

export function executeGit(args: string[], cwd: string): string {
    const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
        throw result.error;
    return result.stdout;
}

function listScanRoots(repoRoot: string): string[] {
    const scanRoots = [repoRoot];
    const submoduleLines = executeGit(["submodule", "foreach", "--quiet", "--recursive", "pwd"], repoRoot).split("\n");
    for (let i = 0; i < submoduleLines.length; i++) {
        const isEmpty = submoduleLines[i].length === 0;
        if (isEmpty)
            continue;
        scanRoots.push(submoduleLines[i]);
    }
    return scanRoots;
}

function getPathWithDiskCase(absolutePath: string): string {
    // git keeps the old name after a change of letter case only, so take that name from the disk.
    // const diskPath = realpathSync.native(absolutePath);
    // a helper can remove the file after the existence check: each later read skips it
    const diskPath = readRealPathIfPresent(absolutePath) ?? absolutePath;
    const isSameButCase = diskPath.toLowerCase() === absolutePath.toLowerCase();
    return isSameButCase ? diskPath : absolutePath;
}

function listAbsolutePathsOfRoot(scanRoot: string): string[] {
    const absolutePaths: string[] = [];
    // const lines = executeGit(["ls-files", "--cached", "--others", "--exclude-standard", "*.ts", "*.html", "*.css"], scanRoot).split("\n");
    const lines = executeGit(["ls-files", "--cached", "--others", "--exclude-standard", "*.ts", "*.html", "*.css", "*.py"], scanRoot).split("\n");
    for (let i = 0; i < lines.length; i++) {
        const isEmpty = lines[i].length === 0;
        if (isEmpty)
            continue;
        const absolutePath = resolve(scanRoot, lines[i]);
        const existsOnDisk = existsSync(absolutePath);
        if (!existsOnDisk)
            continue;
        absolutePaths.push(getPathWithDiskCase(absolutePath));
    }
    return absolutePaths;
}

export function listFilesToScan(repoRoot: string): string[] {
    const absolutePaths: string[] = [];
    const scanRoots = listScanRoots(repoRoot);
    for (let r = 0; r < scanRoots.length; r++)
        absolutePaths.push(...listAbsolutePathsOfRoot(scanRoots[r]));
    return filterUniqueDebtCheckedFiles(absolutePaths);
}
