import { spawnSync, type SpawnSyncReturns } from "node:child_process";

export function isLoadCandidate(filePath: string, hasImportWork: boolean): boolean {
    if (hasImportWork)
        return false;
    const isTestFile = filePath.endsWith(".test.ts");
    if (isTestFile)
        return false;
    const isSpecFile = filePath.endsWith(".spec.ts");
    if (isSpecFile)
        return false;
    const isTypeScriptFile = filePath.endsWith(".ts");
    if (!isTypeScriptFile)
        return false;
    return true;
}

function getFirstFilledLine(text: string): string {
    for (const line of text.split("\n")) {
        const isFilled = line.trim() !== "";
        if (isFilled)
            return line;
    }
    return "";
}

// Bun prints source lines before the error line, and a source line can hold "Error:" too.
function getErrorLine(text: string): string {
    for (const line of text.split("\n")) {
        const isSourceLine = /^\s*\d+ \|/.test(line);
        if (isSourceLine)
            continue;
        const isBunErrorLine = line.startsWith("error:");
        if (isBunErrorLine)
            return line;
        const isNamedErrorLine = line.includes("Error:");
        if (isNamedErrorLine)
            return line;
    }
    return getFirstFilledLine(text);
}

function getFailureText(run: SpawnSyncReturns<string>): string {
    const spawnError = run.error as NodeJS.ErrnoException | undefined;
    const hasTimedOut = spawnError?.code === "ETIMEDOUT";
    if (hasTimedOut)
        return "timed out";
    return getErrorLine(run.stderr);
}

export function listLoadFailures(filePaths: string[], timeoutMilliseconds = 20000): { filePath: string; errorText: string }[] {
    const failures: { filePath: string; errorText: string }[] = [];
    for (const filePath of filePaths) {
        const run = spawnSync("bun", [`${import.meta.dirname}/loadOneFile.ts`, filePath], { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", timeout: timeoutMilliseconds });
        if (run.status !== 0)
            failures.push({ filePath, errorText: getFailureText(run) });
    }
    return failures;
}
