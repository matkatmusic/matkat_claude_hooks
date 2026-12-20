#!/usr/bin/env bun
// Usage: bun listCommon.ts <first list> <second list>. Prints the lines of the first list that the second list has.
import { readListLines } from "./readListLines.ts";

// A line is in the result as often as both lists have it: items with the same text stay separate items.
export function listCommonLines(firstLines: string[], secondLines: string[]): string[] {
    const matchCounts = new Map<string, number>();
    for (const line of secondLines)
        matchCounts.set(line, (matchCounts.get(line) ?? 0) + 1);
    const commonLines: string[] = [];
    for (const line of firstLines) {
        const matchesLeft = matchCounts.get(line) ?? 0;
        if (matchesLeft > 0) {
            matchCounts.set(line, matchesLeft - 1);
            commonLines.push(line);
        }
    }
    return commonLines;
}

function main(): void {
    const listArguments = process.argv.slice(2);
    if (listArguments.length !== 2)
        throw new Error("Usage: bun listCommon.ts <first list> <second list>");
    for (const line of listCommonLines(readListLines(listArguments[0]), readListLines(listArguments[1])))
        console.log(line);
}

if (import.meta.main)
    main();
