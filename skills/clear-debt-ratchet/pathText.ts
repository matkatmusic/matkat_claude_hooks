// Changes the written paths that name a renamed file.
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { listCommentRanges, hideRanges } from "./commentRanges.ts";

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

function formatTokenInFolders(holderPath: string, repoRoot: string, token: string, folders: string, oldName: string, writtenName: string, newWrittenName: string, renames: Map<string, string>): string {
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

function formatPathToken(holderPath: string, repoRoot: string, token: string, renames: Map<string, string>, newBaseNames: Map<string, string>): string {
    const nameStart = token.lastIndexOf("/") + 1;
    const folders = token.slice(0, nameStart);
    const writtenName = token.slice(nameStart);
    const oldName = writtenName.replace(/\.js$/, ".ts");
    const newBaseName = newBaseNames.get(oldName);
    if (newBaseName === undefined)
        return token;
    const newWrittenName = writtenName === oldName ? newBaseName : newBaseName.replace(/\.ts$/, ".js");
    // A name with no folder cannot be placed. Every old file of that name gets the same new name.
    if (folders === "")
        return newWrittenName;
    return formatTokenInFolders(holderPath, repoRoot, token, folders, oldName, writtenName, newWrittenName, renames);
}

// Changes each path with a file ending that names a renamed file, outside comments.
export function formatPathText(holderPath: string, repoRoot: string, text: string, renames: Map<string, string>, newBaseNames: Map<string, string>): string {
    const liveText = hideRanges(text, listCommentRanges(holderPath, text));
    // const pathPattern = /[\w@./-]+\.(?:ts|js)(?![\w-]|\.\w)/g;
    const pathPattern = /[\w@./-]+\.(?:ts|js|py)(?![\w-]|\.\w)/g;
    let newText = "";
    let position = 0;
    for (const match of liveText.matchAll(pathPattern)) {
        newText += text.slice(position, match.index) + formatPathToken(holderPath, repoRoot, match[0], renames, newBaseNames);
        position = match.index + match[0].length;
    }
    return newText + text.slice(position);
}
