import { listCommandParts, type CommandPart } from "./bashCommandParts.ts";
import { listWrittenArguments } from "./bashWrittenArguments.ts";
import { isUnsurePart } from "./bashUnsureWrites.ts";
import { joinFolderAndWord, listPlacedParts, type PlacedPart } from "./bashFolders.ts";
import { listShellTexts, listUnsureWords } from "./bashUnsureWords.ts";

function listPlacedWords(folder: string | null, words: string[]): string[] {
    const placedWords: string[] = [];
    for (const word of words) {
        const isDevice = word.startsWith("/dev/");
        if (isDevice)
            continue;
        // an unknown folder makes the command unsure, so this word only shows that there is a write
        placedWords.push(folder === null ? word : joinFolderAndWord(folder, word));
    }
    return placedWords;
}

// Replaced: each word now gets the folder of its part.
//     for (const word of [...listWrittenArguments(part.programName, part.args), ...part.targets]) {
//         const isDevice = word.startsWith("/dev/");
//         if (!isDevice)
//             writtenWords.push(word);
//     }
function listExactWrittenWords(parts: PlacedPart[]): string[] {
    const writtenWords: string[] = [];
    for (const part of parts) {
        writtenWords.push(...listPlacedWords(part.argumentFolder, listWrittenArguments(part.programName, part.args)));
        writtenWords.push(...listPlacedWords(part.shellFolder, part.targets));
    }
    return writtenWords;
}

// The text of bash -c or sh -c, when that text writes a file.
function containsShellTextWrite(part: CommandPart): boolean {
    for (const text of listShellTexts(part)) {
        const writtenWords = listWrittenWords(text);
        return writtenWords.length > 0;
    }
    return false;
    // Replaced: listShellTexts in bashUnsureWords.ts finds the -c text.
    // const shells = new Set(["bash", "sh", "zsh"]);
    // const isShell = shells.has(part.programName);
    // if (!isShell)
    //     return false;
    // for (let i = 0; i < part.args.length; i++) {
    //     const isTextFlag = /^-[a-z]*c$/.test(part.args[i]);
    //     if (!isTextFlag)
    //         continue;
    //     const writtenWords = listWrittenWords(part.args[i + 1] ?? "");
    //     return writtenWords.length > 0;
    // }
    // return false;
}

// A part after cd to an unknown folder, or a git write with -C to an unknown folder.
function isInUnknownFolder(part: PlacedPart): boolean {
    if (part.shellFolder === null)
        return true;
    if (part.argumentFolder !== null)
        return false;
    return listWrittenArguments(part.programName, part.args).length > 0;
}

function containsWriteInUnknownFolder(parts: PlacedPart[], writtenWords: string[]): boolean {
    const hasWrite = writtenWords.length > 0;
    if (!hasWrite)
        return false;
    for (const part of parts) {
        const isUnknownFolder = isInUnknownFolder(part);
        if (isUnknownFolder)
            return true;
    }
    return false;
}

function containsUnsureWrite(parts: PlacedPart[], writtenWords: string[]): boolean {
    for (const part of parts) {
        const isUnsure = isUnsurePart(part);
        if (isUnsure)
            return true;
        const writesInShellText = containsShellTextWrite(part);
        if (writesInShellText)
            return true;
        // after cd, the written path starts at a folder that the reader does not follow
        // const isWriteAfterFolderChange = part.programName === "cd" && hasWrite;
        // if (isWriteAfterFolderChange)
        //     return true;
    }
    return containsWriteInUnknownFolder(parts, writtenWords);
}

// Moved to bashUnsureWords.ts, which also reads each named folder when a folder is unknown.
// function listNamedPaths(folder: string, words: string[]): string[] {
//     const namedPaths: string[] = [];
//     // the stop signs of the path pattern in debtFiles.ts
//     const pathTextPattern = /[^\s'"<>|;&=]+/g;
//     for (const found of words.join(" ").matchAll(pathTextPattern))
//         namedPaths.push(joinFolderAndWord(folder, found[0]));
//     return namedPaths;
// }
// function listUnsureWords(command: string, parts: PlacedPart[]): string[] {
//     const folders = new Set<string | null>();
//     const words: string[] = [];
//     for (const part of parts) {
//         folders.add(part.shellFolder).add(part.argumentFolder);
//         words.push(...listNamedPaths(part.argumentFolder ?? "", part.words));
//         words.push(...listNamedPaths(part.shellFolder ?? "", part.targets));
//     }
//     const hasUnknownFolder = folders.has(null);
//     if (hasUnknownFolder)
//         return [command];
//     folders.delete("");
//     const hasMovedFolder = folders.size > 0;
//     return hasMovedFolder ? words : [command];
// }

// The words of a Bash command that name a file the command writes. An unsure command gives each path that it names.
export function listWrittenWords(command: string): string[] {
    // const parts = listCommandParts(command);
    const parts = listPlacedParts(listCommandParts(command));
    const writtenWords = listExactWrittenWords(parts);
    const isUnsure = containsUnsureWrite(parts, writtenWords);
    // return isUnsure ? [command] : writtenWords;
    return isUnsure ? listUnsureWords(command, parts) : writtenWords;
}
