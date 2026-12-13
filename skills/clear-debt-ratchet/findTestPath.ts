// Finds the test file path of one source file.
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { listTestFileCandidates } from "../../debt-ratchet/debtCompute.ts";

function isRunByPluginTest(packageFolder: string, sourcePath: string): boolean {
    const packagePath = `${packageFolder}/package.json`;
    const hasPackage = existsSync(packagePath);
    if (!hasPackage)
        return false;
    const scripts: Record<string, string> = JSON.parse(readFileSync(packagePath, "utf8")).scripts ?? {};
    const commands = Object.values(scripts).join("\n");
    let isCovered = false;
    for (const match of commands.matchAll(/claude plugin test ([^\s&|;]+)/g)) {
        const isInside = sourcePath.startsWith(`${resolve(packageFolder, match[1])}/`);
        if (isInside)
            isCovered = true;
    }
    return isCovered;
}

function getNewTypeScriptTestPath(sourcePath: string, projectTop: string): string {
    const stem = `${dirname(sourcePath)}/${basename(sourcePath, ".ts")}`;
    let folder = dirname(sourcePath);
    while (true) {
        const isPluginTested = isRunByPluginTest(folder, sourcePath);
        if (isPluginTested)
            return `${stem}.spec.ts`;
        const isLastFolder = folder === projectTop || folder === dirname(folder);
        if (isLastFolder)
            return `${stem}.test.ts`;
        folder = dirname(folder);
    }
}

export function getNewTestPath(sourcePath: string, projectTop: string): string {
    const isPythonFile = sourcePath.endsWith(".py");
    if (isPythonFile)
        return `${dirname(sourcePath)}/test_${basename(sourcePath)}`;
    return getNewTypeScriptTestPath(sourcePath, projectTop);
}

// The same root that debtCompute uses: a file in a submodule has the submodule root.
function readFileRepoRoot(sourcePath: string): string {
    const gitRoot = spawnSync("git", ["-C", dirname(sourcePath), "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    const isInsideRepo = gitRoot.status === 0;
    if (!isInsideRepo)
        throw new Error(`${sourcePath} is not inside a git repo: ${gitRoot.stderr}`);
    return gitRoot.stdout.trim();
}

export function findExistingTestPath(sourcePath: string): string | undefined {
    const isTsFile = sourcePath.endsWith(".ts");
    const isPythonFile = sourcePath.endsWith(".py");
    if (!isTsFile) {
        if (!isPythonFile)
            return undefined;
    }
    for (const candidate of listTestFileCandidates(sourcePath, readFileRepoRoot(sourcePath))) {
        const candidateExists = existsSync(candidate);
        if (candidateExists)
            return candidate;
    }
    return undefined;
}
