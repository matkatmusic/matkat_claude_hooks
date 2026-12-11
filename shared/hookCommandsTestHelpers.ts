// test-helpers
import { readdirSync, readFileSync, type Dirent } from "node:fs";
import { join } from "node:path";

export function getRepoRoot(): string {
    return new URL("..", import.meta.url).pathname;
}

function getSkippedFolderNames(): string[] {
    return ["node_modules", ".git"];
}

function getSkippedRelativeFolders(): string[] {
    return ["tests/external/tmux_lib", "typesafe-template/mod/typesafe-checks"];
}

export function getJavascriptRuntimes(): string[] {
    return ["bun", "node"];
}

function isSkippedFolder(entryName: string, relativePath: string): boolean {
    const isSkippedName = getSkippedFolderNames().includes(entryName);
    const isSkippedSubmodule = getSkippedRelativeFolders().includes(relativePath);
    return isSkippedName || isSkippedSubmodule;
}

function findHooksJsonFilesInEntry(folder: string, relativeFolder: string, entry: Dirent): string[] {
    const relativePath = relativeFolder === "" ? entry.name : `${relativeFolder}/${entry.name}`;
    const isDirectory = entry.isDirectory();
    if (!isDirectory) {
        const isHooksJson = entry.name === "hooks.json";
        return isHooksJson ? [relativePath] : [];
    }
    const isSkipped = isSkippedFolder(entry.name, relativePath);
    if (isSkipped)
        return [];
    return findHooksJsonFiles(join(folder, entry.name), relativePath);
}

export function findHooksJsonFiles(folder: string, relativeFolder: string): string[] {
    const found: string[] = [];
    const entries = readdirSync(folder, { withFileTypes: true });
    for (const entry of entries)
        found.push(...findHooksJsonFilesInEntry(folder, relativeFolder, entry));
    return found;
}

function collectCommandStringsFromObject(value: object, commands: string[]): void {
    for (const [key, child] of Object.entries(value)) {
        if (key === "command") {
            if (typeof child === "string")
                commands.push(child);
        }
        collectCommandStrings(child, commands);
    }
}

function collectCommandStrings(value: unknown, commands: string[]): void {
    const isArray = Array.isArray(value);
    if (isArray) {
        for (const item of value)
            collectCommandStrings(item, commands);
        return;
    }
    if (value === null)
        return;
    if (typeof value !== "object")
        return;
    collectCommandStringsFromObject(value, commands);
}

function isMissingSpaceAfterRuntime(command: string): boolean {
    for (const runtime of getJavascriptRuntimes()) {
        const startsWithRuntime = command.startsWith(runtime);
        if (startsWithRuntime) {
            if (command[runtime.length] !== " ")
                return true;
        }
    }
    return false;
}

export function findBadCommandsInHooksJson(relativePath: string): string[] {
    const commands: string[] = [];
    const hooksJson = JSON.parse(readFileSync(join(getRepoRoot(), relativePath), "utf8"));
    collectCommandStrings(hooksJson, commands);
    const badCommands: string[] = [];
    for (const command of commands) {
        const isMissingSpace = isMissingSpaceAfterRuntime(command);
        if (isMissingSpace)
            badCommands.push(`${relativePath}: ${command}`);
    }
    return badCommands;
}
