#!/usr/bin/env bun
// The debt check of a fix helper for each file kind that the full scan takes.
// Exit 0: no message. 1: messages printed. 2: a path is missing. 3: this program failed.
// import { existsSync, realpathSync } from "node:fs";
// import { dirname } from "node:path";
// import { applyRuffFix, countPythonMessages, isPythonFile } from "../../debt-ratchet/debtPython.ts";
// import { readRepoRoot } from "./repoFiles.ts";
import { existsSync } from "node:fs";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { filterUniqueDebtCheckedFiles } from "../../shared/debtFiles.ts";
import { listPythonCheckItems } from "./listPythonCheckItems.ts";
import { listTypeScriptCheckItems } from "./listTypeScriptCheckItems.ts";
// import { formatBatch, selectBatch, RuleGroup, type CheckItem } from "./checkBatch.ts";
import { formatBatch, selectBatch, type CheckItem } from "./checkBatch.ts";
import { readKindArgument } from "./checkKinds.ts";
import { listKindItems } from "./listExtraCheckItems.ts";

// function printPythonMessages(path: string): number {
//     const realFilePath = realpathSync(path);
//     const repoRoot = readRepoRoot(dirname(realFilePath), new Map());
//     applyRuffFix(realFilePath, repoRoot);
//     const { eslintMessages } = countPythonMessages(realFilePath, repoRoot);
//     for (const message of eslintMessages)
//         console.log(`${path}:${message.line}:${message.column} ${message.message}`);
//     return eslintMessages.length;
// }
// function printPathMessages(path: string): number {
//     const isPython = isPythonFile(path);
//     if (isPython)
//         return printPythonMessages(path);
//     console.log(`no Python check for ${path}`);
//     return 0;
// }
// function printMessagesOfPaths(paths: string[]): number {
//     let messageCount = 0;
//     for (const path of paths) {
//         const isPresent = existsSync(path);
//         if (!isPresent) {
//             console.log(path);
//             return 2;
//         }
//         messageCount += printPathMessages(path);
//     }
//     return messageCount > 0 ? 1 : 0;
// }

// The one place that picks the item lister for each file kind.
function listItemsOfPath(path: string, pathIndex: number): CheckItem[] {
    const isPython = isPythonFile(path);
    if (isPython)
        return listPythonCheckItems(path, pathIndex);
    return listTypeScriptCheckItems(path, pathIndex);
}

function listItemsOfPaths(paths: string[]): CheckItem[] {
    const items: CheckItem[] = [];
    for (const [pathIndex, path] of paths.entries())
        items.push(...listItemsOfPath(path, pathIndex));
    return items;
}

// --kind testForm does this now: checkKinds.ts.
// // A file that does not parse has an unknown form, so it stays.
// function listTestFormItems(items: CheckItem[]): CheckItem[] {
//     const formItems: CheckItem[] = [];
//     for (const item of items) {
//         const isForm = item.group === RuleGroup.TestForm || item.group === RuleGroup.Unparsed;
//         if (isForm)
//             formItems.push(item);
//     }
//     return formItems;
// }

function findMissingPath(paths: string[]): string | undefined {
    for (const path of paths) {
        const isPresent = existsSync(path);
        if (!isPresent)
            return path;
    }
    return undefined;
}

// The flags can stand at any place in the arguments.
function listPaths(programArguments: string[]): string[] {
    const paths: string[] = [];
    for (const [index, programArgument] of programArguments.entries()) {
        // const isFormFlag = programArgument === "--test-form-only";
        const isKindFlag = programArgument === "--kind";
        const isKindWord = programArguments[index - 1] === "--kind";
        const isAllFlag = programArgument === "--all";
        const isJsonFlag = programArgument === "--json";
        // const isFlag = isKindFlag || isKindWord || isAllFlag;
        const isFlag = isKindFlag || isKindWord || isAllFlag || isJsonFlag;
        if (!isFlag)
            paths.push(programArgument);
    }
    return paths;
}

// checkJob.ts reads the items as JSON: the group of an item is safer than its text.
function formatOutputLines(batch: CheckItem[], waitingCount: number, isJson: boolean): string[] {
    if (isJson)
        return [JSON.stringify(batch)];
    return formatBatch(batch, waitingCount);
}

async function printCheck(programArguments: string[]): Promise<number> {
    const paths = listPaths(programArguments);
    const missingPath = findMissingPath(paths);
    if (missingPath !== undefined) {
        console.log(missingPath);
        return 2;
    }
    // a kind that the scan does not take has no debt, so it gets no check and no write
    const checkedPaths = filterUniqueDebtCheckedFiles(paths);
    const items = await listKindItems(checkedPaths, listItemsOfPaths(checkedPaths), readKindArgument(programArguments));
    // undefined keeps the limit of one batch
    const messageLimit = programArguments.includes("--all") ? Number.POSITIVE_INFINITY : undefined;
    const { batch, waitingCount } = selectBatch(items, messageLimit);
    // for (const line of formatBatch(batch, waitingCount))
    for (const line of formatOutputLines(batch, waitingCount, programArguments.includes("--json")))
        console.log(line);
    return batch.length > 0 ? 1 : 0;
}

// Exit 1 means "repair and run again", so a crash needs its own code.
function stopAfterCrash(error: unknown): void {
    console.error(error);
    process.exit(3);
}

async function main(): Promise<void> {
    process.on("uncaughtException", stopAfterCrash);
    process.on("unhandledRejection", stopAfterCrash);
    process.exitCode = await printCheck(process.argv.slice(2));
}

if (import.meta.main) {
    main();
}
