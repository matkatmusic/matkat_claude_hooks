// Runs the type check of the Python files that the debt ratchet scans.
import { existsSync } from "node:fs";
import { relative } from "node:path";
import { getPythonCommand } from "../../debt-ratchet/debtPython.ts";
// import { getPythonCommand, listUnparsedPythonPaths } from "../../debt-ratchet/debtPython.ts";
import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { listPythonTestFaults } from "./pythonTestFaults.ts";
import type { TypeCheckError } from "./typeChecks.ts";

// The one gate: empty until listFilesToScan gives .py files.
export function listPythonPaths(repoRoot: string): string[] {
    const pythonPaths: string[] = [];
    for (const path of listFilesToScan(repoRoot)) {
        const isPythonFile = path.endsWith(".py");
        if (isPythonFile)
            pythonPaths.push(path);
    }
    return pythonPaths;
}

// export function listPythonLeftForYouLines(pythonPaths: string[], hasPyright: boolean): string[] {
//     const hasNoFiles = pythonPaths.length === 0;
//     if (hasNoFiles)
//         return [];
//     const lines: string[] = [];
//     for (const path of listUnparsedPythonPaths(pythonPaths))
//         lines.push(`left for you: ${path} does not parse. It was skipped.`);
//     if (!hasPyright)
//         lines.push("left for you: pyright is not installed. The loop checked only that each .py file parses.");
//     return lines;
// }

export function parsePyrightErrors(repoRoot: string, output: string): TypeCheckError[] {
    const typeErrors: TypeCheckError[] = [];
    for (const diagnostic of JSON.parse(output).generalDiagnostics) {
        const isError = diagnostic.severity === "error";
        if (!isError)
            continue;
        // A syntax message has no rule.
        const code: string = diagnostic.rule ?? "pyrightSyntax";
        typeErrors.push({ tsconfigPath: repoRoot, filePath: diagnostic.file, line: diagnostic.range.start.line + 1, code, message: diagnostic.message });
    }
    return typeErrors;
}

// Without this, pyright reads the packages of the python on PATH, not of the project.
function listEnvironmentArguments(repoRoot: string): string[] {
    const projectPython = `${repoRoot}/.venv/bin/python`;
    const hasNoEnvironment = !existsSync(projectPython);
    if (hasNoEnvironment)
        return [];
    return ["--pythonpath", projectPython];
}

export async function executePyrightCheck(repoRoot: string, pythonPaths: string[]): Promise<TypeCheckError[]> {
    // const command = ["pyright", "--outputjson", ...pythonPaths];
    const command = ["pyright", "--outputjson", ...listEnvironmentArguments(repoRoot), ...pythonPaths];
    const child = Bun.spawn(command, { cwd: repoRoot, stdout: "pipe", stderr: "pipe" });
    const readings = [new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited] as const;
    const [output, errorOutput, exitCode] = await Promise.all(readings);
    // Exit code 1 is a normal report with errors.
    const hasFailed = exitCode > 1;
    if (hasFailed)
        throw new Error(`${command.join(" ")} gave exit code ${exitCode}:\n${output}${errorOutput}`);
    return parsePyrightErrors(repoRoot, output);
}

// The last File line names the checked file: the lines before it are in the parser.
function parseSyntaxError(repoRoot: string, filePath: string, errorOutput: string): TypeCheckError {
    const lineMatch = [...errorOutput.matchAll(/File ".*", line (\d+)/g)].at(-1);
    const errorMatch = errorOutput.match(/^(\w*Error): (.*)$/m);
    const hasNoLine = lineMatch === undefined;
    if (hasNoLine)
        throw new Error(errorOutput);
    const hasNoErrorName = errorMatch === null;
    if (hasNoErrorName)
        throw new Error(errorOutput);
    const [, code, detail] = errorMatch;
    // The baseline key has no file, so the message holds the path.
    const message = `${relative(repoRoot, filePath)}: ${detail}`;
    return { tsconfigPath: repoRoot, filePath, line: Number(lineMatch[1]), code, message };
}

async function executeSyntaxCheck(repoRoot: string, filePath: string): Promise<TypeCheckError[]> {
    // const command = [...getPythonCommand(), "-m", "ast", filePath];
    // -P keeps the project folder off the import path: its own ast.py must not run.
    const command = [...getPythonCommand(), "-P", "-m", "ast", filePath];
    // The parser prints the whole tree on stdout: a pipe that nobody reads fills and stops it.
    const child = Bun.spawn(command, { cwd: repoRoot, stdout: "ignore", stderr: "pipe" });
    const [errorOutput, exitCode] = await Promise.all([new Response(child.stderr).text(), child.exited]);
    const hasNoError = exitCode === 0;
    if (hasNoError)
        return [];
    return [parseSyntaxError(repoRoot, filePath, errorOutput)];
}

export async function executePythonChecks(repoRoot: string, pythonPaths: string[], hasPyright: boolean): Promise<TypeCheckError[]> {
    const hasNoFiles = pythonPaths.length === 0;
    if (hasNoFiles)
        return [];
    const typeErrors = await executeParseOrTypeCheck(repoRoot, pythonPaths, hasPyright);
    return [...typeErrors, ...listPythonTestFaults(repoRoot, pythonPaths)];
}

// pyright when it is installed, else only the parser.
async function executeParseOrTypeCheck(repoRoot: string, pythonPaths: string[], hasPyright: boolean): Promise<TypeCheckError[]> {
    if (hasPyright)
        return executePyrightCheck(repoRoot, pythonPaths);
    // throw new Error("The Python parse check for a computer with no pyright is not built (plan item S5A-4).");
    const syntaxErrors: TypeCheckError[] = [];
    // ponytail: one Python start for each file.
    for (const pythonPath of pythonPaths)
        syntaxErrors.push(...(await executeSyntaxCheck(repoRoot, pythonPath)));
    return syntaxErrors;
}
