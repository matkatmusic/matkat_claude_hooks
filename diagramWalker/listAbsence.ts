#!/usr/bin/env bun
// Usage: bun listAbsence.ts [<list>]. Prints "none" when the list has no line.
import { readListLines } from "./readListLines.ts";

function main(): void {
    const listArguments = process.argv.slice(2);
    if (listArguments.length > 1)
        throw new Error("Usage: bun listAbsence.ts [<list>]");
    // Joining no argument gives the empty list.
    if (readListLines(listArguments.join("")).length === 0)
        console.log("none");
}

if (import.meta.main)
    main();
