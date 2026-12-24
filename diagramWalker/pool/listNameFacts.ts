// The facts of each badly named function of one file, so a helper picks all names in one request.
// import { readFileSync, realpathSync } from "node:fs";
// import { realpathSync } from "node:fs";
import { existsSync, realpathSync } from "node:fs";
// import { relative } from "node:path";
import { dirname, relative } from "node:path";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { DefinitionLanguage, listDefinitionsOfName } from "../../debt-ratchet/debtSameFunctionName.ts";
import { readGitLines } from "../../skills/clear-debt-ratchet/repoFiles.ts";
// import ts from "typescript";
import { computeDebt } from "../../debt-ratchet/debtCompute.ts";
import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
// import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
// import { executePythonScript } from "../../skills/clear-debt-ratchet/executePythonScript.ts";
import { readTextIfPresent } from "../../skills/clear-debt-ratchet/listedFiles.ts";
// import type { FunctionSpan } from "../../skills/clear-debt-ratchet/listPythonCheckItems.ts";

// const SPANS_SCRIPT = `${import.meta.dirname}/../../skills/clear-debt-ratchet/listPythonFunctionSpans.py`;
// function getSpansScriptPath(): string {
//     return `${import.meta.dirname}/../../skills/clear-debt-ratchet/listPythonFunctionSpans.py`;
// }

interface NamedPlace {
    name: string;
    line: number;
    column: number;
}

// function readLines(path: string): string[] {
//     return readFileSync(path, "utf8").split(/\r\n|\r|\n/);
// }

// The names and their messages come in the same order. computeDebt with false changes no file.
function listNamedPlaces(filePath: string): NamedPlace[] {
    const debt = computeDebt(filePath, false)!;
    const messages: EslintMessage[] = debt.eslintMessages!;
    const places: NamedPlace[] = [];
    for (const message of messages) {
        const isMisnamed = message.message.startsWith("Function names need a verb");
        if (!isMisnamed)
            continue;
        const name = debt.misnamedFunctionNames![places.length];
        places.push({ name, line: message.line, column: message.column });
    }
    return places;
}

// function isInsidePythonFunction(source: string, line: number): boolean {
//     const spans = executePythonScript<FunctionSpan[]>(getSpansScriptPath(), { source });
//     let holdingCount = 0;
//     for (const span of spans) {
//         const isHolding = line >= span.firstLine && line <= span.lastLine;
//         if (isHolding)
//             holdingCount += 1;
//     }
//     // The function itself holds its name line.
//     return holdingCount > 1;
// }

// function findNodeAt(sourceFile: ts.SourceFile, position: number, node: ts.Node): ts.Node | undefined {
//     const isName = ts.isIdentifier(node) && node.getStart(sourceFile) === position;
//     if (isName)
//         return node;
//     return ts.forEachChild(node, findNodeAt.bind(null, sourceFile, position));
// }

// function isInsideTypeScriptFunction(source: string, place: NamedPlace): boolean {
//     const sourceFile = ts.createSourceFile("checked.ts", source, ts.ScriptTarget.Latest, true);
//     const position = sourceFile.getPositionOfLineAndCharacter(place.line - 1, place.column - 1);
//     // The parent of the name is its own declaration, so the search starts above it.
//     let node: ts.Node | undefined = findNodeAt(sourceFile, position, sourceFile)!.parent.parent;
//     while (node !== undefined) {
//         if (ts.isFunctionLike(node))
//             return true;
//         node = node.parent;
//     }
//     return false;
// }

// function isInsideFunction(filePath: string, place: NamedPlace): boolean {
//     const source = readFileSync(filePath, "utf8");
//     if (isPythonFile(filePath))
//         return isInsidePythonFunction(source, place.line);
//     return isInsideTypeScriptFunction(source, place);
// }

// function formatHeaderLine(filePath: string, place: NamedPlace): string {
//     const headerLine = `${filePath}:${place.line} ${place.name}`;
//     if (isInsideFunction(filePath, place))
//         return `${headerLine} (inside another function: rename it by hand)`;
//     return headerLine;
// }

function listCallerLinesOfFile(repoRoot: string, path: string, filePath: string, place: NamedPlace): string[] {
    const wholeWord = new RegExp(`(?<![\\w$])${place.name.replaceAll("$", "\\$")}(?![\\w$])`);
    const lines = readTextIfPresent(path)?.split(/\r\n|\r|\n/) ?? [];
    const callerLines: string[] = [];
    for (const [index, line] of lines.entries()) {
        const isDefinition = path === filePath && index + 1 === place.line;
        if (isDefinition)
            continue;
        const hasName = wholeWord.test(line);
        if (hasName)
            callerLines.push(`${relative(repoRoot, path)}:${index + 1} ${line.trim()}`);
    }
    return callerLines;
}

function listCallerLines(repoFolder: string, filePath: string, place: NamedPlace): string[] {
    const repoRoot = realpathSync(repoFolder);
    const callerLines: string[] = [];
    for (const path of listFilesToScan(repoFolder))
        callerLines.push(...listCallerLinesOfFile(repoRoot, path, filePath, place));
    if (callerLines.length <= 3)
        return callerLines;
    return [...callerLines.slice(0, 3), `and ${callerLines.length - 3} more`];
}

// // The lines of the badly named functions that have no pick, so a helper renames them by hand.
// export function listHandRenameLines(filePath: string): number[] {
//     const handRenameLines: number[] = [];
//     for (const place of listNamedPlaces(filePath)) {
//         if (isInsideFunction(filePath, place))
//             handRenameLines.push(place.line);
//     }
//     return handRenameLines;
// }

export function listTwinNames(debtLines: string[]): string[] {
    const names = new Set<string>();
    for (const debtLine of debtLines)
        names.add(debtLine.match(/Two functions have the name `([^`]+)`/)![1]);
    return [...names];
}

export function listTwinDefinitions(filePath: string, name: string): { file: string; line: number }[] {
    const [fileRoot] = readGitLines(dirname(filePath), ["rev-parse", "--show-toplevel"]);
    const language = isPythonFile(filePath) ? DefinitionLanguage.Python : DefinitionLanguage.TypeScript;
    return listDefinitionsOfName(fileRoot, name, language);
}

// a queue line has no line number, so the places come from the lister
export function listTwinPlaces(filePath: string, debtLines: string[]): NamedPlace[] {
    const places: NamedPlace[] = [];
    if (!existsSync(filePath))
        return places;
    const realPath = realpathSync(filePath);
    for (const name of listTwinNames(debtLines)) {
        for (const definition of listTwinDefinitions(realPath, name)) {
            if (definition.file === realPath)
                places.push({ name, line: definition.line, column: 1 });
        }
    }
    return places;
}

export function listNameFacts(repoFolder: string, filePath: string, places?: NamedPlace[]): string[] {
    // const lines = readLines(filePath);
    const lines = readTextIfPresent(filePath)?.split(/\r\n|\r|\n/);
    // a gone file has no facts; the job check then ends the job
    if (lines === undefined)
        return [];
    const facts: string[] = [];
    for (const place of places ?? listNamedPlaces(filePath)) {
        // facts.push(formatHeaderLine(filePath, place));
        facts.push(`${filePath}:${place.line} ${place.name}`);
        facts.push(...lines.slice(place.line - 1, place.line + 4));
        facts.push("callers:");
        facts.push(...listCallerLines(repoFolder, filePath, place));
    }
    return facts;
}
