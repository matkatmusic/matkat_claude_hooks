#!/usr/bin/env bun
// Renames each file of a file name debt log, changes the old name in code and config files, and prints the live lines that it leaves.
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, relative, resolve } from "node:path";
import ts from "typescript";
import { listTestFileCandidates } from "../../debt-ratchet/debtCompute.ts";
import { readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";

function formatLowerCase(capitals: string): string {
    return capitals.toLowerCase();
}

function formatStem(oldStem: string): string {
    const wordPattern = /[a-zA-Z0-9]+/g;
    const leadingCapitals = /^[A-Z]+(?=[A-Z][a-z])|^[A-Z]+/;
    let stem = "";
    for (const [word] of oldStem.matchAll(wordPattern)) {
        const isFirstWord = stem === "";
        if (isFirstWord)
            stem = word.replace(leadingCapitals, formatLowerCase);
        else
            stem += word[0].toUpperCase() + word.slice(1);
    }
    return stem;
}

// The naming rule reads only the text before the first dot.
export function getCamelCaseFileName(fileName: string): string {
    const dotIndex = fileName.indexOf(".");
    const stem = formatStem(fileName.slice(0, dotIndex));
    const goodStemPattern = /^[a-z][a-zA-Z0-9]*$/;
    const isGoodStem = goodStemPattern.test(stem);
    if (!isGoodStem)
        throw new Error(`There is no name that follows the rule for ${fileName}. Rename it by hand.`);
    return `${stem}${fileName.slice(dotIndex)}`;
}

function readGitLines(folder: string, gitArguments: string[]): string[] {
    const run = spawnSync("git", gitArguments, { cwd: folder, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    const hasFailed = run.status !== 0;
    if (hasFailed)
        throw new Error(`git ${gitArguments.join(" ")} failed in ${folder}: ${run.stderr}`);
    const lines: string[] = [];
    for (const line of run.stdout.split("\n")) {
        const hasText = line !== "";
        if (hasText)
            lines.push(line);
    }
    return lines;
}

// One git call for each folder, because a log can list 1000 files.
function readRepoRoot(folder: string, repoRoots: Map<string, string>): string {
    const knownRoot = repoRoots.get(folder);
    if (knownRoot !== undefined)
        return knownRoot;
    const repoRoot = readGitLines(folder, ["rev-parse", "--show-toplevel"])[0];
    repoRoots.set(folder, repoRoot);
    return repoRoot;
}

// A listed file and its test files.
function listFilesToRename(listedPath: string, repoRoots: Map<string, string>): string[] {
    const repoRoot = readRepoRoot(dirname(listedPath), repoRoots);
    const paths = [listedPath];
    // The fourth candidate, tests/test-<name>.ts, can never follow the naming rule.
    for (const candidate of listTestFileCandidates(listedPath, repoRoot).slice(0, 3)) {
        const candidateExists = existsSync(candidate);
        if (candidateExists)
            paths.push(candidate);
    }
    return paths;
}

function addRename(renames: Map<string, string>, oldPath: string): void {
    const newPath = `${dirname(oldPath)}/${getCamelCaseFileName(basename(oldPath))}`;
    const isNewName = newPath !== oldPath;
    if (isNewName)
        renames.set(oldPath, newPath);
}

function listRenames(listedPaths: string[]): Map<string, string> {
    const renames = new Map<string, string>();
    const repoRoots = new Map<string, string>();
    for (const listedPath of listedPaths) {
        const listedExists = existsSync(listedPath);
        if (!listedExists)
            throw new Error(`The debt log names a file that does not exist: ${listedPath}. Run debtRatchetReport.ts again.`);
        for (const oldPath of listFilesToRename(listedPath, repoRoots))
            addRename(renames, oldPath);
    }
    return renames;
}

// macOS ignores letter case. The file itself is not a clash when only its letter case changes.
function validateNameIsFree(oldPath: string, newPath: string): void {
    const wantedName = basename(newPath).toLowerCase();
    for (const entry of readdirSync(dirname(newPath))) {
        const isSameName = entry.toLowerCase() === wantedName;
        if (isSameName) {
            const isOtherFile = entry !== basename(oldPath);
            if (isOtherFile)
                throw new Error(`The new name is already taken: ${newPath}. Nothing is changed.`);
        }
    }
}

// Runs before any change, so a taken name leaves the repo as it was.
function validateNewNames(renames: Map<string, string>): void {
    const newPaths = new Set<string>();
    for (const [oldPath, newPath] of renames) {
        const lowerNewPath = newPath.toLowerCase();
        const isUsedTwice = newPaths.has(lowerNewPath);
        if (isUsedTwice)
            throw new Error(`Two files get the same new name: ${newPath}. Nothing is changed.`);
        newPaths.add(lowerNewPath);
        validateNameIsFree(oldPath, newPath);
    }
}

function addFilesOfRoot(files: string[], root: string): void {
    const listArguments = ["-c", "core.quotePath=false", "ls-files", "--cached", "--others", "--exclude-standard"];
    for (const line of readGitLines(root, listArguments)) {
        const listedPath = resolve(root, line);
        const pathExists = existsSync(listedPath);
        if (!pathExists)
            continue;
        const isFile = lstatSync(listedPath).isFile();
        if (isFile)
            files.push(realpathSync.native(listedPath));
    }
}

// Every file of the repo and its submodules that git does not ignore.
function listRepoFiles(repoRoot: string): string[] {
    const submodules = readGitLines(repoRoot, ["submodule", "foreach", "--quiet", "--recursive", "pwd"]);
    const files: string[] = [];
    for (const root of [repoRoot, ...submodules])
        addFilesOfRoot(files, root);
    return files;
}

function listImportTargets(importerPath: string, specifier: string): string[] {
    const target = resolve(dirname(importerPath), specifier);
    const targets = [target, `${target}.ts`, `${target}.d.ts`];
    // "./name.js" means name.ts when there is no name.js.
    const targetExists = existsSync(target);
    if (!targetExists)
        targets.push(target.replace(/\.js$/, ".ts"));
    return targets;
}

function findRenamedImport(importerPath: string, specifier: string, renames: Map<string, string>): string | undefined {
    const isRelative = specifier.startsWith(".");
    if (!isRelative)
        return undefined;
    for (const candidate of listImportTargets(importerPath, specifier)) {
        const isRenamed = renames.has(candidate);
        if (isRenamed)
            return candidate;
    }
    return undefined;
}

// Keeps the folders and the ending that the import text had.
function formatSpecifier(specifier: string, oldPath: string, newPath: string): string {
    const nameStart = specifier.lastIndexOf("/") + 1;
    const folders = specifier.slice(0, nameStart);
    const writtenName = specifier.slice(nameStart);
    const oldName = basename(oldPath);
    const newName = basename(newPath);
    if (writtenName === oldName)
        return `${folders}${newName}`;
    if (`${writtenName}.ts` === oldName)
        return `${folders}${newName.slice(0, -".ts".length)}`;
    if (`${writtenName}.d.ts` === oldName)
        return `${folders}${newName.slice(0, -".d.ts".length)}`;
    return `${folders}${newName.replace(/\.ts$/, ".js")}`;
}

function compareLaterPlaceFirst(first: ts.FileReference, second: ts.FileReference): number {
    return second.pos - first.pos;
}

function replaceSpecifier(text: string, position: number, oldSpecifier: string, newSpecifier: string): string {
    // The position is the place of the opening quote.
    const start = position + 1;
    const end = start + oldSpecifier.length;
    const writtenText = text.slice(start, end);
    if (writtenText !== oldSpecifier)
        throw new Error(`Cannot find the import text ${oldSpecifier} at place ${position}.`);
    return `${text.slice(0, start)}${newSpecifier}${text.slice(end)}`;
}

function formatOneImport(filePath: string, text: string, reference: ts.FileReference, renames: Map<string, string>): string {
    const oldPath = findRenamedImport(filePath, reference.fileName, renames);
    if (oldPath === undefined)
        return text;
    const newSpecifier = formatSpecifier(reference.fileName, oldPath, renames.get(oldPath)!);
    return replaceSpecifier(text, reference.pos, reference.fileName, newSpecifier);
}

function formatImportText(filePath: string, text: string, renames: Map<string, string>): string {
    const imports = ts.preProcessFile(text, true, true).importedFiles;
    // Back to front, so the places before a change stay right.
    imports.sort(compareLaterPlaceFirst);
    let newText = text;
    let lastPosition = -1;
    for (const reference of imports) {
        const isRepeat = reference.pos === lastPosition;
        lastPosition = reference.pos;
        if (!isRepeat)
            newText = formatOneImport(filePath, newText, reference, renames);
    }
    return newText;
}

// True for "name.ts", "name.js" and "/name" of an old file, as a whole path part.
// One set lookup for each word, so 1000 renames stay fast.
function containsOldName(line: string, oldStems: Set<string>): boolean {
    const extension = /\.(ts|js)$/;
    for (const [word] of line.matchAll(/\/?[\w-]+(?:\.[\w-]+)*/g)) {
        const hasSlash = word.startsWith("/");
        const name = hasSlash ? word.slice(1) : word;
        const stem = name.replace(extension, "");
        const isFileText = hasSlash || stem !== name;
        if (isFileText) {
            const isOldName = oldStems.has(stem);
            if (isOldName)
                return true;
        }
    }
    return false;
}

// A line that still names an old file: a script, a page, a document or a string.
// function listLeftoverLines(shownPath: string, text: string, oldStems: Set<string>): string[] {
//     const isBinary = text.includes("\u0000");
//     if (isBinary)
//         return [];
//     const leftovers: string[] = [];
//     const lines = text.split("\n");
//     for (let index = 0; index < lines.length; index++) {
//         const hasOldName = containsOldName(lines[index], oldStems);
//         if (hasOldName)
//             leftovers.push(`left for you: ${shownPath}:${index + 1}: ${lines[index].trim().slice(0, 160)}`);
//     }
//     return leftovers;
// }

type TextRange = [number, number];

// A slash after one of these is a division, not the start of a regex.
function isDivisionBefore(previousKind: ts.SyntaxKind): boolean {
    const kinds = [ts.SyntaxKind.Identifier, ts.SyntaxKind.NumericLiteral, ts.SyntaxKind.StringLiteral, ts.SyntaxKind.CloseParenToken, ts.SyntaxKind.CloseBracketToken, ts.SyntaxKind.CloseBraceToken, ts.SyntaxKind.ThisKeyword];
    return kinds.includes(previousKind);
}

// Scans one token. A regex and the text after a template expression need a second scan.
function scanToken(scanner: ts.Scanner, braceStack: string[], previousKind: ts.SyntaxKind): ts.SyntaxKind {
    let kind = scanner.scan();
    const isSlash = kind === ts.SyntaxKind.SlashToken || kind === ts.SyntaxKind.SlashEqualsToken;
    if (isSlash) {
        if (!isDivisionBefore(previousKind))
            kind = scanner.reScanSlashToken();
    }
    if (kind === ts.SyntaxKind.OpenBraceToken)
        braceStack.push("{");
    if (kind === ts.SyntaxKind.TemplateHead)
        braceStack.push("${");
    if (kind === ts.SyntaxKind.CloseBraceToken) {
        const isTemplateExpression = braceStack.pop() === "${";
        if (isTemplateExpression)
            kind = scanner.reScanTemplateToken(false);
        if (kind === ts.SyntaxKind.TemplateMiddle)
            braceStack.push("${");
    }
    return kind;
}

function listScriptCommentRanges(text: string): TextRange[] {
    const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text);
    const braceStack: string[] = [];
    const ranges: TextRange[] = [];
    let previousKind = ts.SyntaxKind.Unknown;
    for (let kind = scanToken(scanner, braceStack, previousKind); kind !== ts.SyntaxKind.EndOfFileToken; kind = scanToken(scanner, braceStack, previousKind)) {
        const isComment = kind === ts.SyntaxKind.SingleLineCommentTrivia || kind === ts.SyntaxKind.MultiLineCommentTrivia;
        const isSpace = kind === ts.SyntaxKind.WhitespaceTrivia || kind === ts.SyntaxKind.NewLineTrivia;
        if (isComment)
            ranges.push([scanner.getTokenStart(), scanner.getTokenEnd()]);
        if (!isComment && !isSpace)
            previousKind = kind;
    }
    return ranges;
}

// The first group of the pattern is the comment.
function listGroupRanges(text: string, pattern: RegExp): TextRange[] {
    const ranges: TextRange[] = [];
    for (const match of text.matchAll(pattern)) {
        const isComment = match[1] !== undefined;
        if (isComment)
            ranges.push([match.index, match.index + match[1].length]);
    }
    return ranges;
}

function listCommentRanges(filePath: string, text: string): TextRange[] {
    const scriptPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
    if (scriptPattern.test(filePath))
        return listScriptCommentRanges(text);
    if (filePath.endsWith(".md"))
        return [[0, text.length]];
    if (filePath.endsWith(".html"))
        return listGroupRanges(text, /(<!--[\s\S]*?-->)/g);
    const isHashComment = filePath.endsWith(".toml") || filePath.endsWith(".sh");
    if (isHashComment)
        return listGroupRanges(text, /"(?:[^"\\\n]|\\.)*"|'[^'\n]*'|(#[^\n]*)/g);
    return [];
}

// The same length as the text: a comment turns into spaces, so every place stays right.
function maskRanges(text: string, ranges: TextRange[]): string {
    let masked = "";
    let position = 0;
    for (const [start, end] of ranges) {
        masked += text.slice(position, start) + text.slice(start, end).replace(/[^\n]/g, " ");
        position = end;
    }
    return masked + text.slice(position);
}

interface LeftoverLines {
    liveLines: string[];
    commentLineCount: number;
}

// A live line that still names an old file is printed. A comment line with an old name is only counted.
function listLeftoverLines(filePath: string, shownPath: string, text: string, oldStems: Set<string>): LeftoverLines {
    const leftovers: LeftoverLines = { liveLines: [], commentLineCount: 0 };
    const isBinary = text.includes("\u0000");
    if (isBinary)
        return leftovers;
    const lines = text.split("\n");
    const liveLines = maskRanges(text, listCommentRanges(filePath, text)).split("\n");
    for (let index = 0; index < lines.length; index++) {
        const hasLiveOldName = containsOldName(liveLines[index], oldStems);
        if (hasLiveOldName)
            leftovers.liveLines.push(`left for you: ${shownPath}:${index + 1}: ${lines[index].trim().slice(0, 160)}`);
        if (!hasLiveOldName) {
            const hasOldName = containsOldName(lines[index], oldStems);
            if (hasOldName)
                leftovers.commentLineCount++;
        }
    }
    return leftovers;
}

// The folders that a written path can start from. A "./" path can also start at the repo top, like a command that runs there.
function listFolderCandidates(holderPath: string, repoRoot: string, folders: string): string[] {
    if (folders.startsWith("../"))
        return [resolve(dirname(holderPath), folders)];
    if (folders.startsWith("./"))
        return [resolve(dirname(holderPath), folders), resolve(repoRoot, folders)];
    return [resolve(repoRoot, folders), resolve(dirname(holderPath), folders)];
}

function isRenamedTarget(folder: string, oldName: string, writtenName: string, renames: Map<string, string>): boolean {
    const isRenamed = renames.has(resolve(folder, oldName));
    if (!isRenamed)
        return false;
    // "./name.js" means name.ts only when there is no name.js.
    return oldName === writtenName || !existsSync(resolve(folder, writtenName));
}

function formatPathToken(holderPath: string, repoRoot: string, token: string, renames: Map<string, string>, newBaseNames: Map<string, string>): string {
    const nameStart = token.lastIndexOf("/") + 1;
    const folders = token.slice(0, nameStart);
    const writtenName = token.slice(nameStart);
    const oldName = writtenName.replace(/\.js$/, ".ts");
    const newBaseName = newBaseNames.get(oldName);
    if (newBaseName === undefined)
        return token;
    const newWrittenName = writtenName === oldName ? newBaseName : newBaseName.replace(/\.ts$/, ".js");
    // A name with no folder cannot be placed. The new name is the same for every old file of that name.
    if (folders === "")
        return newWrittenName;
    // The first folder that holds a file of that name decides, so a file next to the holder wins.
    for (const folder of listFolderCandidates(holderPath, repoRoot, folders)) {
        const hasFile = existsSync(resolve(folder, oldName));
        if (hasFile) {
            const isTarget = isRenamedTarget(folder, oldName, writtenName, renames);
            return isTarget ? `${folders}${newWrittenName}` : token;
        }
    }
    return token;
}

// Changes each path with a file ending that names a renamed file, outside comments.
function formatPathText(holderPath: string, repoRoot: string, text: string, renames: Map<string, string>, newBaseNames: Map<string, string>): string {
    const liveText = maskRanges(text, listCommentRanges(holderPath, text));
    const pathPattern = /[\w@./-]+\.(?:ts|js)(?![\w-]|\.\w)/g;
    let newText = "";
    let position = 0;
    for (const match of liveText.matchAll(pathPattern)) {
        newText += text.slice(position, match.index) + formatPathToken(holderPath, repoRoot, match[0], renames, newBaseNames);
        position = match.index + match[0].length;
    }
    return newText + text.slice(position);
}

// function formatNewText(filePath: string, text: string, renames: Map<string, string>): string {
//     const scriptPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
//     const isScript = scriptPattern.test(filePath);
//     if (!isScript)
//         return text;
//     return formatImportText(filePath, text, renames);
// }

function formatNewText(filePath: string, repoRoot: string, text: string, renames: Map<string, string>, newBaseNames: Map<string, string>): string {
    const scriptPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
    const importedText = scriptPattern.test(filePath) ? formatImportText(filePath, text, renames) : text;
    const pathTextPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|json|toml|html|sh)$/;
    const isPathText = pathTextPattern.test(filePath);
    if (!isPathText)
        return importedText;
    return formatPathText(filePath, repoRoot, importedText, renames, newBaseNames);
}

// interface RepoChanges {
//     newTexts: Map<string, string>;
//     leftovers: string[];
// }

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

// Reads each file one time and writes nothing, so a throw leaves every file as it was.
function collectRepoChanges(repoRoot: string, renames: Map<string, string>): RepoChanges {
    const oldStems = listOldStems(renames);
    const newBaseNames = new Map<string, string>();
    for (const [oldPath, newPath] of renames)
        newBaseNames.set(basename(oldPath), basename(newPath));
    // const changes: RepoChanges = { newTexts: new Map(), leftovers: [] };
    const changes: RepoChanges = { newTexts: new Map(), leftovers: [], commentLineCount: 0 };
    for (const filePath of listRepoFiles(repoRoot)) {
        const text = readFileSync(filePath, "utf8");
        const newText = formatNewText(filePath, repoRoot, text, renames, newBaseNames);
        const isChanged = newText !== text;
        if (isChanged)
            changes.newTexts.set(filePath, newText);
        const shownPath = relative(repoRoot, renames.get(filePath) ?? filePath);
        const leftoverLines = listLeftoverLines(filePath, shownPath, newText, oldStems);
        // changes.leftovers.push(...listLeftoverLines(shownPath, newText, oldStems));
        changes.leftovers.push(...leftoverLines.liveLines);
        changes.commentLineCount += leftoverLines.commentLineCount;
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
    // if (isCaseChangeOnly)
    //     console.log(`git does not see this change of letter case. Stage it with: git -C '${dirname(oldPath)}' mv -f '${basename(oldPath)}' '${basename(newPath)}'`);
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
