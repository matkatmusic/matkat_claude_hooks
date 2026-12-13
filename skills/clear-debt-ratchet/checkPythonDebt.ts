#!/usr/bin/env bun
// The debt check of a fix helper for .py files: eslint skips a .py file and exits 0.
import { existsSync, realpathSync } from "node:fs";
import { dirname } from "node:path";
import { applyRuffFix, countPythonMessages, isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { readRepoRoot } from "./repoFiles.ts";

function printPythonMessages(path: string): number {
    const realFilePath = realpathSync(path);
    const repoRoot = readRepoRoot(dirname(realFilePath), new Map());
    applyRuffFix(realFilePath, repoRoot);
    const { eslintMessages } = countPythonMessages(realFilePath, repoRoot);
    for (const message of eslintMessages)
        console.log(`${path}:${message.line}:${message.column} ${message.message}`);
    return eslintMessages.length;
}

function printPathMessages(path: string): number {
    const isPython = isPythonFile(path);
    if (isPython)
        return printPythonMessages(path);
    console.log(`no Python check for ${path}`);
    return 0;
}

function printMessagesOfPaths(paths: string[]): number {
    let messageCount = 0;
    for (const path of paths) {
        const isPresent = existsSync(path);
        if (!isPresent) {
            console.log(path);
            return 2;
        }
        messageCount += printPathMessages(path);
    }
    return messageCount > 0 ? 1 : 0;
}

function main(): void {
    process.exitCode = printMessagesOfPaths(process.argv.slice(2));
}

if (import.meta.main) {
    main();
}
