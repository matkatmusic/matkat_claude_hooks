#!/usr/bin/env bun
// Usage: bun printDebtCounts.ts <start debt list> <end debt list>. Prints the number of items in each list.
import { readListLines } from "./readListLines.ts";

export function formatDebtCounts(startLines: string[], endLines: string[]): string {
    return `Debt count at the start: ${startLines.length}. Debt count at the end: ${endLines.length}.`;
}

function main(): void {
    const listArguments = process.argv.slice(2);
    if (listArguments.length !== 2)
        throw new Error("Usage: bun printDebtCounts.ts <start debt list> <end debt list>");
    console.log(formatDebtCounts(readListLines(listArguments[0]), readListLines(listArguments[1])));
}

if (import.meta.main)
    main();
