// Runs the type check of every tsconfig.json that git tracks.
import { existsSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { executeGit } from "../../debt-ratchet/debtRatchetReportScan.ts";

export interface TypeCheckError {
    tsconfigPath: string;
    filePath: string;
    line: number;
    code: string;
    message: string;
}

function isCheckedTsconfig(path: string): boolean {
    const isTsconfig = basename(path) === "tsconfig.json";
    if (!isTsconfig)
        return false;
    const isInClaudePlugin = `/${path}`.includes("/.claude-plugin/");
    if (isInClaudePlugin)
        return false;
    return !path.includes("node_modules/");
}

export function listTsconfigPaths(repoRoot: string): string[] {
    const tsconfigPaths: string[] = [];
    for (const path of executeGit(["ls-files", "--recurse-submodules"], repoRoot).split("\n")) {
        const isChecked = isCheckedTsconfig(path);
        if (!isChecked)
            continue;
        const absolutePath = resolve(repoRoot, path);
        const existsOnDisk = existsSync(absolutePath);
        if (existsOnDisk)
            tsconfigPaths.push(absolutePath);
    }
    return tsconfigPaths;
}

export function parseTypeErrors(tsconfigPath: string, output: string): TypeCheckError[] {
    const typeErrors: TypeCheckError[] = [];
    for (const outputLine of output.split("\n")) {
        const match = outputLine.match(/^(?:(.+?)\((\d+),\d+\): )?error (TS(?!18003:)\d+): (.*)$/);
        const isErrorLine = match !== null;
        if (!isErrorLine)
            continue;
        const [, namedFile = tsconfigPath, lineText = "0", code, message] = match;
        typeErrors.push({ tsconfigPath, filePath: resolve(dirname(tsconfigPath), namedFile), line: Number(lineText), code, message });
    }
    return typeErrors;
}

// TS18003: the tsconfig has no input files, so there is nothing to check.
export function isNoInputsOutput(output: string): boolean {
    const errorCodePattern = /error TS\d+/g;
    const errorCodes = String(output.match(errorCodePattern));
    return errorCodes === "error TS18003";
}

// A failed tsc with no error line failed for another cause, unless it had no input files.
function validateFailedTypeCheck(output: string, failureText: string): void {
    const hasNoInputs = isNoInputsOutput(output);
    if (!hasNoInputs)
        throw new Error(failureText);
}

async function executeTypeCheck(tsconfigPath: string): Promise<TypeCheckError[]> {
    const command = ["bunx", "tsc", "--noEmit", "-p", tsconfigPath];
    const child = Bun.spawn(command, { cwd: dirname(tsconfigPath), stdout: "pipe", stderr: "pipe" });
    const readings = [new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited] as const;
    const [output, errorOutput, exitCode] = await Promise.all(readings);
    const typeErrors = parseTypeErrors(tsconfigPath, output);
    const hasFailed = exitCode !== 0;
    if (hasFailed) {
        const hasNoErrorLine = typeErrors.length === 0;
        if (hasNoErrorLine)
            validateFailedTypeCheck(output, `${command.join(" ")} gave exit code ${exitCode}:\n${output}${errorOutput}`);
    }
    return typeErrors;
}

export async function executeTypeChecks(tsconfigPaths: string[]): Promise<TypeCheckError[]> {
    const runningChecks: Promise<TypeCheckError[]>[] = [];
    for (const tsconfigPath of tsconfigPaths)
        runningChecks.push(executeTypeCheck(tsconfigPath));
    return (await Promise.all(runningChecks)).flat();
}
