#!/usr/bin/env bun
// Usage: bun listJoin.ts [<list> ...]. Prints each line of each list, in order.
import { readListLines } from "./readListLines.ts";

export function mergeLines(lists: string[][]): string[] {
    const mergedLines: string[] = [];
    for (const list of lists)
        mergedLines.push(...list);
    return mergedLines;
}

function main(): void {
    const lists: string[][] = [];
    for (const listArgument of process.argv.slice(2))
        lists.push(readListLines(listArgument));
    for (const line of mergeLines(lists))
        console.log(line);
}

if (import.meta.main)
    main();
