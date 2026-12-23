#!/usr/bin/env bun
// Renames files of a file name debt log, fixes old names in text, prints leftover live lines.
import { isUtf8 } from "node:buffer";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, relative } from "node:path";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
// import { addPutBackGroups, removePutBackUnits } from "./failedRenames.ts";
// import { formatImportText } from "./importText.ts";
import { formatCodeText, isCodeFile, listStemMaps, type StemMaps } from "./wholeWordRename.ts";
// import { readLapState } from "./lapState.ts";
import { listLeftoverLines } from "./leftoverLines.ts";
import { readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { formatPathText } from "./pathText.ts";
// import { collectPythonChanges, isPythonPathText, listOldPythonStems, listRenamedPythonStems } from "./pythonImports.ts";
import { collectPythonChanges, listOldPythonStems, listRenamedPythonStems } from "./pythonImports.ts";
// import { listRenames, validateNewNames } from "./renameList.ts";
import { validateNewNames } from "./renameList.ts";
import { listRenameUnits } from "./renameUnits.ts";
import { splitUnitsByNameClash } from "./splitUnitsByNameClash.ts";
import { readBytesIfPresent } from "./listedFiles.ts";
import { listRepoFiles, readGitLines, readRepoRoot } from "./repoFiles.ts";

// function formatNewText(filePath: string, repoRoot: string, text: string, renames: Map<string, string>, newBaseNames: Map<string, string>, repoRoots: Map<string, string>): string {
// Writing such a file back would change its bytes, so its names stay and the file is listed.
function addUnreadFile(changes: RepoChanges, filePath: string, text: string, stems: StemMaps): void {
    const holdsOldName = formatCodeText(filePath, text, stems) !== text;
    if (holdsOldName)
        changes.leftovers.push(`leftover: ${filePath} is not UTF-8 text. Its names were not changed.`);
}

function formatNewText(filePath: string, repoRoot: string, text: string, renames: Map<string, string>, newBaseNames: Map<string, string>, repoRoots: Map<string, string>, ambiguousBaseNames: Set<string>, stems: StemMaps): string {
    // const scriptPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
    // const isScript = scriptPattern.test(filePath);
    // const importedText = isScript ? formatImportText(filePath, text, renames) : text;
    // const pathTextPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|json|toml|html|sh)$/;
    // const isPathText = pathTextPattern.test(filePath);
    // const isScriptPathText = pathTextPattern.test(filePath);
    // const isPathText = isScriptPathText || isPythonPathText(filePath, renames);
    // if (!isPathText)
    //     return importedText;
    // A file in a submodule can write a path from the submodule top.
    // const holderRoot = readRepoRoot(dirname(filePath), repoRoots);
    // const holderRootText = formatPathText(filePath, holderRoot, importedText, renames, newBaseNames);
    // return formatPathText(filePath, repoRoot, holderRootText, renames, newBaseNames);
    // const isBinary = text.includes("\u0000");
    // A byte that is not valid text reads as U+FFFD, so writing the text back would change the file.
    // User ruling: a code file gets one whole word replace, strings and comments included.
    // A code file here is valid UTF-8, so its U+FFFD is a real letter.
    const isCode = isCodeFile(filePath);
    if (isCode && !text.includes("\u0000"))
        return formatCodeText(filePath, text, stems);
    const isBinary = text.includes("\u0000") || text.includes("\uFFFD");
    if (isBinary)
        return text;
    const holderRoot = readRepoRoot(dirname(filePath), repoRoots);
    // // One pass over the written names first: the import step then reads the new names, which it does not know as old names.
    // const pathedText = formatPathText(filePath, repoRoot, text, renames, newBaseNames, ambiguousBaseNames, holderRoot);
    // const scriptPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
    // const isScript = scriptPattern.test(filePath);
    // return isScript ? formatImportText(filePath, pathedText, renames) : pathedText;
    return formatPathText(filePath, repoRoot, text, renames, newBaseNames, ambiguousBaseNames, holderRoot);
}

export interface RepoChanges {
    newTexts: Map<string, string>;
    leftovers: string[];
    commentLineCount: number;
}

function listOldStems(renames: Map<string, string>): Set<string> {
    const oldStems = new Set<string>();
    for (const oldPath of renames.keys()) {
        // oldStems.add(basename(oldPath, ".ts"));
        const isPythonName = isPythonFile(oldPath);
        if (!isPythonName)
            // containsOldName strips only these two endings. A .css or .html name stays whole.
            oldStems.add(basename(oldPath).replace(/\.(ts|js)$/, ""));
    }
    return oldStems;
}

function listNewBaseNames(renames: Map<string, string>): Map<string, string> {
    const newBaseNames = new Map<string, string>();
    for (const [oldPath, newPath] of renames)
        newBaseNames.set(basename(oldPath), basename(newPath));
    return newBaseNames;
}

// Fills firstNewBaseNames. A name that gets a second, different new name is ambiguous.
function addClashingBaseNames(ambiguousBaseNames: Set<string>, firstNewBaseNames: Map<string, string>, renames: Map<string, string>): void {
    for (const [oldPath, newPath] of renames) {
        const oldBaseName = basename(oldPath);
        const firstNewBaseName = firstNewBaseNames.get(oldBaseName);
        const isFirstSeen = firstNewBaseName === undefined;
        if (isFirstSeen)
            firstNewBaseNames.set(oldBaseName, basename(newPath));
        if (!isFirstSeen) {
            const hasOtherNewName = firstNewBaseName !== basename(newPath);
            if (hasOtherNewName)
                ambiguousBaseNames.add(oldBaseName);
        }
    }
}

// A bare name is ambiguous when a file that keeps its name has it, or when two renamed files with it get different new names.
function listAmbiguousBaseNames(repoFiles: string[], renames: Map<string, string>): Set<string> {
    const ambiguousBaseNames = new Set<string>();
    const firstNewBaseNames = new Map<string, string>();
    addClashingBaseNames(ambiguousBaseNames, firstNewBaseNames, renames);
    for (const repoFile of repoFiles) {
        const isRenamed = renames.has(repoFile);
        const keptBaseName = basename(repoFile);
        const hasRenamedName = firstNewBaseNames.has(keptBaseName.replace(/\.js$/, ".ts"));
        if (!isRenamed && hasRenamedName)
            ambiguousBaseNames.add(keptBaseName);
    }
    return ambiguousBaseNames;
}

function addLeftoverLinesToChanges(changes: RepoChanges, filePath: string, repoRoot: string, renames: Map<string, string>, newText: string, oldStems: Set<string>): void {
    const shownPath = relative(repoRoot, renames.get(filePath) ?? filePath);
    // const leftoverLines = listLeftoverLines(filePath, shownPath, newText, oldStems);
    const leftoverLines = listLeftoverLines(filePath, shownPath, newText, oldStems, listOldPythonStems(renames));
    changes.leftovers.push(...leftoverLines.liveLines);
    changes.commentLineCount += leftoverLines.commentLineCount;
}

// What each file of one rename needs.
interface RenameContext {
    repoRoot: string;
    renames: Map<string, string>;
    pythonSources: Map<string, string>;
    oldStems: Set<string>;
    newBaseNames: Map<string, string>;
    stems: StemMaps;
    ambiguousBaseNames: Set<string>;
    repoRoots: Map<string, string>;
}

// const text = readFileSync(filePath, "utf8");
// const isUnreadCode = isCodeFile(filePath) && !isUtf8(readFileSync(filePath));
function addFileChange(changes: RepoChanges, filePath: string, context: RenameContext): void {
    const bytes = readBytesIfPresent(filePath);
    if (bytes !== undefined)
        addChangeOfBytes(changes, filePath, bytes, context);
}

function addChangeOfBytes(changes: RepoChanges, filePath: string, bytes: Buffer, context: RenameContext): void {
    const text = bytes.toString("utf8");
    const isUnreadCode = isCodeFile(filePath) && !isUtf8(bytes);
    if (isUnreadCode) {
        addUnreadFile(changes, filePath, text, context.stems);
        return;
    }
    const newText = formatNewText(filePath, context.repoRoot, context.pythonSources.get(filePath) ?? text, context.renames, context.newBaseNames, context.repoRoots, context.ambiguousBaseNames, context.stems);
    const isChanged = newText !== text;
    if (isChanged)
        changes.newTexts.set(filePath, newText);
    addLeftoverLinesToChanges(changes, filePath, context.repoRoot, context.renames, newText, context.oldStems);
}

// Reads each file one time and writes nothing, so a throw leaves every file as it was.
function collectRepoChanges(repoRoot: string, renames: Map<string, string>, pythonSources: Map<string, string>): RepoChanges {
    const repoFiles = listRepoFiles(repoRoot);
    const ambiguousBaseNames = listAmbiguousBaseNames(repoFiles, renames);
    const context: RenameContext = { repoRoot, renames, pythonSources, oldStems: listOldStems(renames), newBaseNames: listNewBaseNames(renames), stems: listStemMaps(renames), ambiguousBaseNames, repoRoots: new Map() };
    const changes: RepoChanges = { newTexts: new Map(), leftovers: [], commentLineCount: 0 };
    const lockFilePattern = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|[^/]*\.lockb?)$/;
    // The dependency folder rule is in listRepoFiles.
    for (const filePath of repoFiles) {
        const isLockFile = lockFilePattern.test(filePath);
        if (!isLockFile)
            addFileChange(changes, filePath, context);
    }
    return changes;
}

function renameFile(oldPath: string, newPath: string): void {
    const isCaseChangeOnly = oldPath.toLowerCase() === newPath.toLowerCase();
    if (isCaseChangeOnly) {
        const isTracked = readGitLines(dirname(oldPath), ["ls-files", "--", basename(oldPath)]).length > 0;
        if (isTracked) {
            // macOS git does not see a letter case change, so git does the rename and stages it.
            readGitLines(dirname(oldPath), ["mv", "-f", "--", basename(oldPath), basename(newPath)]);
            return;
        }
    }
    renameSync(oldPath, newPath);
}

function readFileNameLog(logPath: string): DebtLog {
    const log: DebtLog = JSON.parse(readFileSync(logPath, "utf8"));
    if (!log.isFileNameLayer)
        throw new Error(`${logPath} is not a file name log. Run debtRatchetReport.ts again.`);
    return log;
}

// A case only Python rename changes bare code, so it needs the structure reading code.
function listCaseOnlyPythonRenames(renames: Map<string, string>): Map<string, string> {
    const caseRenames = new Map<string, string>();
    for (const [oldPath, newPath] of renames) {
        const isCaseOnly = oldPath.toLowerCase() === newPath.toLowerCase();
        const isCasePython = isCaseOnly && isPythonFile(oldPath);
        if (isCasePython)
            caseRenames.set(oldPath, newPath);
    }
    return caseRenames;
}

// stderr goes to walker.log, so stdout and the chat text stay as they are.
function reportChangedLines(shownPath: string, oldText: string, newText: string): void {
    const oldLines = oldText.split("\n");
    for (const [index, line] of newText.split("\n").entries()) {
        if (line !== oldLines[index])
            console.error(`renamed: ${shownPath}:${index + 1}: ${line.trim().slice(0, 160)}`);
    }
}

export function applyRenames(repoRoot: string, renames: Map<string, string>): RepoChanges {
    validateNewNames(renames);
    // const changes = collectRepoChanges(repoRoot, renames);
    // const python = collectPythonChanges(repoRoot, renames);
    const python = collectPythonChanges(repoRoot, listCaseOnlyPythonRenames(renames));
    const changes = collectRepoChanges(repoRoot, renames, python.newSources);
    changes.leftovers.push(...python.unresolvedLines);
    // Import text first: if a rename fails, a second run still renames the rest.
    for (const [filePath, newText] of changes.newTexts) {
        const shownPath = relative(repoRoot, renames.get(filePath) ?? filePath);
        reportChangedLines(shownPath, readFileSync(filePath, "utf8"), newText);
        writeFileSync(filePath, newText);
    }
    for (const [oldPath, newPath] of renames)
        renameFile(oldPath, newPath);
    return changes;
}

// function printRenameSummary(renames: Map<string, string>, changes: RepoChanges): void {
//     console.log(`renamed files: ${renames.size}`);
//     console.log(`files with changed import text: ${changes.newTexts.size}`);
//     console.log(`comment lines with an old name: ${changes.commentLineCount}`);
//     for (const line of changes.leftovers)
//         console.log(line);
// }
// function main(): void {
//     const { logPath, repoRoot } = readDebtPaths(process.cwd());
//     const renames = listRenames(Object.keys(readFileNameLog(logPath).files));
//     validateNewNames(renames);
//     ...
// }
// Files that share a new name are not renamed: the loop gives each group to an agent that picks the names.
function main(): void {
    const { logPath, repoRoot } = readDebtPaths(process.cwd());
    const { cleanRenames, groups } = splitUnitsByNameClash(listRenameUnits(Object.keys(readFileNameLog(logPath).files)));
    // const allUnits = listRenameUnits(Object.keys(readFileNameLog(logPath).files));
    // addPutBackGroups(repoRoot, splitUnitsByNameClash(allUnits).groups);
    // const units = removePutBackUnits(allUnits, readLapState(repoRoot).putBackFiles);
    // const { cleanRenames, groups } = splitUnitsByNameClash(units);
    // printRenameSummary(cleanRenames, applyRenames(repoRoot, cleanRenames));
    // for (const group of groups)
    //     console.log(`name group: ${JSON.stringify({ newPaths: group.newPaths, listedPaths: group.listedPaths })}`);
    const { leftovers, commentLineCount } = applyRenames(repoRoot, cleanRenames);
    console.log(JSON.stringify({ needsAgent: groups.length > 0 || leftovers.length > 0 || listRenamedPythonStems(cleanRenames) !== undefined, nameGroups: groups, leftoverLines: leftovers, commentLineCount, oldPythonStems: listRenamedPythonStems(cleanRenames) }));
}

if (import.meta.main)
    main();
