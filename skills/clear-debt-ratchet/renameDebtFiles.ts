#!/usr/bin/env bun
// Renames files of a file name debt log, fixes old names in text, prints leftover live lines.
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, relative } from "node:path";
import { formatImportText } from "./importText.ts";
import { listLeftoverLines } from "./leftoverLines.ts";
import { readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { formatPathText } from "./pathText.ts";
import { listRenames, validateNewNames } from "./renameList.ts";
import { listRepoFiles, readGitLines } from "./repoFiles.ts";

function formatNewText(filePath: string, repoRoot: string, text: string, renames: Map<string, string>, newBaseNames: Map<string, string>): string {
    const scriptPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
    const isScript = scriptPattern.test(filePath);
    const importedText = isScript ? formatImportText(filePath, text, renames) : text;
    const pathTextPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|json|toml|html|sh)$/;
    const isPathText = pathTextPattern.test(filePath);
    if (!isPathText)
        return importedText;
    return formatPathText(filePath, repoRoot, importedText, renames, newBaseNames);
}


interface RepoChanges {
    newTexts: Map<string, string>;
    leftovers: string[];
    commentLineCount: number;
}

function listOldStems(renames: Map<string, string>): Set<string> {
    const oldStems = new Set<string>();
    for (const oldPath of renames.keys())
        oldStems.add(basename(oldPath, ".ts"));
    return oldStems;
}

function listNewBaseNames(renames: Map<string, string>): Map<string, string> {
    const newBaseNames = new Map<string, string>();
    for (const [oldPath, newPath] of renames)
        newBaseNames.set(basename(oldPath), basename(newPath));
    return newBaseNames;
}

function addLeftoverLinesToChanges(changes: RepoChanges, filePath: string, repoRoot: string, renames: Map<string, string>, newText: string, oldStems: Set<string>): void {
    const shownPath = relative(repoRoot, renames.get(filePath) ?? filePath);
    const leftoverLines = listLeftoverLines(filePath, shownPath, newText, oldStems);
    changes.leftovers.push(...leftoverLines.liveLines);
    changes.commentLineCount += leftoverLines.commentLineCount;
}

// Reads each file one time and writes nothing, so a throw leaves every file as it was.
function collectRepoChanges(repoRoot: string, renames: Map<string, string>): RepoChanges {
    const oldStems = listOldStems(renames);
    const newBaseNames = listNewBaseNames(renames);
    const changes: RepoChanges = { newTexts: new Map(), leftovers: [], commentLineCount: 0 };
    for (const filePath of listRepoFiles(repoRoot)) {
        const text = readFileSync(filePath, "utf8");
        const newText = formatNewText(filePath, repoRoot, text, renames, newBaseNames);
        const isChanged = newText !== text;
        if (isChanged)
            changes.newTexts.set(filePath, newText);
        addLeftoverLinesToChanges(changes, filePath, repoRoot, renames, newText, oldStems);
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

function main(): void {
    const { logPath, repoRoot } = readDebtPaths(process.cwd());
    const renames = listRenames(Object.keys(readFileNameLog(logPath).files));
    validateNewNames(renames);
    const { newTexts, leftovers, commentLineCount } = collectRepoChanges(repoRoot, renames);
    // Import text first: if a rename fails, a second run still renames the rest.
    for (const [filePath, newText] of newTexts)
        writeFileSync(filePath, newText);
    for (const [oldPath, newPath] of renames)
        renameFile(oldPath, newPath);
    console.log(`renamed files: ${renames.size}`);
    console.log(`files with changed import text: ${newTexts.size}`);
    console.log(`comment lines with an old name: ${commentLineCount}`);
    for (const line of leftovers)
        console.log(line);
}

if (import.meta.main)
    main();
