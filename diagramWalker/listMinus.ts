#!/usr/bin/env bun
// Usage: bun listMinus.ts <first list> <second list>. Prints the lines of the first list that the second list lacks.
import { readListLines } from "./readListLines.ts";

// Each line of the second list removes one equal line of the first list: items with the same text stay separate items.
export function removeListedLines(firstLines: string[], secondLines: string[]): string[] {
    const removalCounts = new Map<string, number>();
    for (const line of secondLines)
        removalCounts.set(line, (removalCounts.get(line) ?? 0) + 1);
    const keptLines: string[] = [];
    for (const line of firstLines) {
        const removalsLeft = removalCounts.get(line) ?? 0;
        if (removalsLeft > 0)
            removalCounts.set(line, removalsLeft - 1);
        else
            keptLines.push(line);
    }
    return keptLines;
}

function main(): void {
    const listArguments = process.argv.slice(2);
    if (listArguments.length !== 2)
        throw new Error("Usage: bun listMinus.ts <first list> <second list>");
    for (const line of removeListedLines(readListLines(listArguments[0]), readListLines(listArguments[1])))
        console.log(line);
}

if (import.meta.main)
    main();
