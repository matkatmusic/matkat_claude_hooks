// Changes the written paths that name a renamed file.
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
// import { listCommentRanges, hideRanges } from "./commentRanges.ts";

// The folders that a written path can start from. A "./" path can also start at the repo top.
function listFolderCandidates(holderPath: string, repoRoot: string, folders: string): string[] {
    const startsWithParent = folders.startsWith("../");
    if (startsWithParent)
        return [resolve(dirname(holderPath), folders)];
    const startsWithDot = folders.startsWith("./");
    if (startsWithDot)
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

// function formatTokenInFolders(holderPath: string, repoRoot: string, token: string, folders: string, oldName: string, writtenName: string, newWrittenName: string, renames: Map<string, string>): string {
function formatTokenInFolders(holderPath: string, repoRoot: string, holderRoot: string, token: string, folders: string, oldName: string, writtenName: string, newWrittenName: string, renames: Map<string, string>): string {
    // The first folder that holds a file of that name decides, so a file next to the holder wins.
    // for (const folder of listFolderCandidates(holderPath, repoRoot, folders)) {
    for (const folder of [...listFolderCandidates(holderPath, holderRoot, folders), ...listFolderCandidates(holderPath, repoRoot, folders)]) {
        const hasFile = existsSync(resolve(folder, oldName));
        if (hasFile) {
            const isTarget = isRenamedTarget(folder, oldName, writtenName, renames);
            return isTarget ? `${folders}${newWrittenName}` : token;
        }
    }
    // A path that names no file ({tmp}/x.py, a URL) still names the renamed file.
    // return token;
    return `${folders}${newWrittenName}`;
}

// function formatPathToken(holderPath: string, repoRoot: string, token: string, renames: Map<string, string>, newBaseNames: Map<string, string>): string {
function formatPathToken(holderPath: string, repoRoot: string, holderRoot: string, token: string, renames: Map<string, string>, newBaseNames: Map<string, string>, ambiguousBaseNames: Set<string>): string {
    const nameStart = token.lastIndexOf("/") + 1;
    const folders = token.slice(0, nameStart);
    const writtenName = token.slice(nameStart);
    const oldName = writtenName.replace(/\.js$/, ".ts");
    const newBaseName = newBaseNames.get(oldName);
    if (newBaseName === undefined)
        return token;
    const newWrittenName = writtenName === oldName ? newBaseName : newBaseName.replace(/\.ts$/, ".js");
    // A name with no folder cannot be placed. It changes when only renamed files have that name.
    if (folders === "") {
        const isAmbiguous = ambiguousBaseNames.has(writtenName) || ambiguousBaseNames.has(oldName);
        return isAmbiguous ? token : newWrittenName;
    }
    // return formatTokenInFolders(holderPath, repoRoot, token, folders, oldName, writtenName, newWrittenName, renames);
    return formatTokenInFolders(holderPath, repoRoot, holderRoot, token, folders, oldName, writtenName, newWrittenName, renames);
}

// Changes each path with a file ending that names a renamed file, in code, comments and text.
// export function formatPathText(holderPath: string, repoRoot: string, text: string, renames: Map<string, string>, newBaseNames: Map<string, string>): string {
export function formatPathText(holderPath: string, repoRoot: string, text: string, renames: Map<string, string>, newBaseNames: Map<string, string>, ambiguousBaseNames: Set<string> = new Set(), holderRoot: string = repoRoot): string {
    // const liveText = hideRanges(text, listCommentRanges(holderPath, text));
    // const pathPattern = /[\w@./-]+\.(?:ts|js)(?![\w-]|\.\w)/g;
    // const pathPattern = /[\w@./-]+\.(?:ts|js|py)(?![\w-]|\.\w)/g;
    // The look-behind keeps a long word with no ending from costing a scan at each letter.
    const pathPattern = /(?<![\w@./-])[\w@./-]+\.(?:ts|js|py)(?![\w-]|\.\w)/g;
    let newText = "";
    let position = 0;
    // for (const match of liveText.matchAll(pathPattern)) {
    for (const match of text.matchAll(pathPattern)) {
        // newText += text.slice(position, match.index) + formatPathToken(holderPath, repoRoot, match[0], renames, newBaseNames);
        newText += text.slice(position, match.index) + formatPathToken(holderPath, repoRoot, holderRoot, match[0], renames, newBaseNames, ambiguousBaseNames);
        position = match.index + match[0].length;
    }
    return newText + text.slice(position);
}
