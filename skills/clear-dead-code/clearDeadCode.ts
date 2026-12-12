#!/usr/bin/env bun
// Removes full-line commented-out code from a file or folder.
import { execFileSync } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { clearDeadCode } from "./clearDeadCodeInText.ts";
import { clearPythonDeadCode } from "./clearPythonDeadCode.ts";

function listFilesOfPath(path: string): string[] {
    const isFolder = statSync(path).isDirectory();
    if (!isFolder)
        return [path];
    const listing = execFileSync("git", ["ls-files", "--recurse-submodules", "--", "."], { cwd: path, encoding: "utf8" });
    const names = listing.split("\n");
    const files: string[] = [];
    for (let index = 0; index < names.length; index++) {
        const hasName = names[index] !== "";
        if (hasName)
            files.push(join(path, names[index]));
    }
    return files;
}

function clearDeadCodeInFile(file: string): number {
    const extension = extname(file);
    const isMarkdown = extension === ".md";
    if (isMarkdown)
        return 0;
    const isMermaid = extension === ".mmd";
    const isPython = /\.pyi?$/.test(file);
    const result = isPython ? clearPythonDeadCode(file) : clearDeadCode(readFileSync(file, "utf8"), isMermaid, file);
    const isChanged = result.removed > 0;
    if (!isChanged)
        return 0;
    writeFileSync(file, result.text);
    console.log(`${file}: removed ${result.removed} lines`);
    return result.removed;
}

export function clearDeadCodeInPath(path: string): void {
    const files = listFilesOfPath(path);
    let total = 0;
    for (let index = 0; index < files.length; index++) {
        total += clearDeadCodeInFile(files[index]);
    }
    console.log(`total: removed ${total} lines`);
}

function main(): void {
    clearDeadCodeInPath(process.argv[2]);
}

if (import.meta.main) {
    main();
}
