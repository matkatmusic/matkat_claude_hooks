import { listCommandParts, type CommandPart } from "./bashCommandParts.ts";
import { joinFolderAndWord, readFolder, type PlacedPart } from "./bashFolders.ts";

// The text of bash -c, sh -c or zsh -c.
export function listShellTexts(part: CommandPart): string[] {
    const isShell = /^(bash|sh|zsh)$/.test(part.programName);
    if (!isShell)
        return [];
    for (let i = 0; i < part.args.length; i++) {
        const isTextFlag = /^-[a-z]*c$/.test(part.args[i]);
        if (isTextFlag)
            return [part.args[i + 1] ?? ""];
    }
    return [];
}

// The folders that cd, pushd or a -C flag name in this part.
function listFolderArguments(part: CommandPart): string[] {
    const isFolderCommand = /^(cd|pushd)$/.test(part.programName);
    if (isFolderCommand)
        return part.args.slice(-1);
    const folders: string[] = [];
    for (let i = 0; i < part.words.length; i++) {
        const isFolderFlag = part.words[i] === "-C";
        if (isFolderFlag)
            folders.push(part.words[i + 1] ?? "");
    }
    return folders;
}

// Adds each folder that the part names, read from the base folder and from the folder named before it.
function addNamedFolders(folders: Set<string>, part: CommandPart, base: string, chain: string): string {
    let nextChain = chain;
    for (const path of listFolderArguments(part)) {
        const fromBase = readFolder(base, path);
        if (fromBase === null)
            continue;
        nextChain = readFolder(nextChain, path) as string;
        folders.add(fromBase).add(nextChain);
    }
    return nextChain;
}

// Each literal folder that the parts name, also inside bash -c text.
function listNamedFolders(parts: CommandPart[], base: string): string[] {
    const folders = new Set<string>();
    let chain = base;
    for (const part of parts) {
        chain = addNamedFolders(folders, part, base, chain);
        for (const text of listShellTexts(part)) {
            for (const folder of listNamedFolders(listCommandParts(text), chain))
                folders.add(folder);
        }
    }
    return [...folders];
}

// Each path-like text in the words, also inside quoted text, placed in the folder.
function listNamedPaths(folder: string, words: string[]): string[] {
    const namedPaths: string[] = [];
    // the stop signs of the path pattern in debtFiles.ts
    const pathTextPattern = /[^\s'"<>|;&=]+/g;
    for (const found of words.join(" ").matchAll(pathTextPattern))
        namedPaths.push(joinFolderAndWord(folder, found[0]));
    return namedPaths;
}

function containsUnknownFolder(parts: PlacedPart[]): boolean {
    for (const part of parts) {
        if (part.shellFolder === null)
            return true;
        if (part.argumentFolder === null)
            return true;
    }
    return false;
}

// The whole command in the outer folder, and each named path in each named folder.
function listUnknownFolderWords(command: string, parts: PlacedPart[]): string[] {
    const words = [command];
    for (const folder of listNamedFolders(parts, "")) {
        for (const part of parts)
            words.push(...listNamedPaths(folder, [...part.words, ...part.targets]));
    }
    return words;
}

// With a cd or -C folder, each path is read in the folder of its part. Without one, the whole command is read.
function listKnownFolderWords(command: string, parts: PlacedPart[]): string[] {
    const folders = new Set<string>();
    const words: string[] = [];
    for (const part of parts) {
        folders.add(part.shellFolder as string).add(part.argumentFolder as string);
        words.push(...listNamedPaths(part.argumentFolder as string, part.words));
        words.push(...listNamedPaths(part.shellFolder as string, part.targets));
    }
    folders.delete("");
    return folders.size > 0 ? words : [command];
}

// A cd inside bash -c text names one more folder under the folder of that part.
function listShellFolderWords(parts: PlacedPart[]): string[] {
    const words: string[] = [];
    for (const part of parts) {
        for (const text of listShellTexts(part)) {
            for (const folder of listNamedFolders(listCommandParts(text), part.argumentFolder as string))
                words.push(...listNamedPaths(folder, [text]));
        }
    }
    return words;
}

// The words of an unsure command. Only the paths that are files on disk count in the end.
export function listUnsureWords(command: string, parts: PlacedPart[]): string[] {
    const isUnknown = containsUnknownFolder(parts);
    if (isUnknown)
        return listUnknownFolderWords(command, parts);
    return [...listKnownFolderWords(command, parts), ...listShellFolderWords(parts)];
}
