#!/usr/bin/env bun
// Usage: bun applyFileSplit.ts <repoFolder> <splitFiles>. The list has one path on each line. Cuts each file that the program can cut. Prints {"newFiles":[...],"leftFiles":[...]}.
import { readDebtPaths } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { splitLongFiles } from "../skills/clear-debt-ratchet/splitLongFiles.ts";
import { readListLines } from "./readListLines.ts";

function main(): void {
    const [repoFolder, splitFilesText] = process.argv.slice(2);
    if (repoFolder === undefined || splitFilesText === undefined)
        throw new Error("Usage: bun applyFileSplit.ts <repoFolder> <splitFiles>");
    const { repoRoot } = readDebtPaths(repoFolder);
    // The limit is a setting of the dispatcher: it is the same for each repo.
    const { maxFileLines } = readDebtPaths(import.meta.dirname);
    const report = splitLongFiles(repoRoot, readListLines(splitFilesText), maxFileLines);
    console.log(JSON.stringify(report));
}

if (import.meta.main)
    main();
