#!/usr/bin/env bun
// Usage: bun listNewFailingTests.ts <end failing tests> <start failing tests>. Prints the end lines whose test name did not fail at the start.
import { readListLines } from "./readListLines.ts";

// A line is "<file name>: <test name>". The file name can change during the run.
function readTestName(line: string): string {
    const separatorIndex = line.indexOf(": ");
    if (separatorIndex === -1)
        return line;
    return line.slice(separatorIndex + 2);
}

function readTestNames(lines: string[]): string[] {
    const testNames: string[] = [];
    for (const line of lines)
        testNames.push(readTestName(line));
    return testNames;
}

// Each start line removes one end line with an equal test name.
export function listNewFailingTests(endLines: string[], startLines: string[]): string[] {
    const unmatchedNames = readTestNames(startLines);
    const newLines: string[] = [];
    for (const line of endLines) {
        const nameIndex = unmatchedNames.indexOf(readTestName(line));
        if (nameIndex === -1)
            newLines.push(line);
        else
            unmatchedNames.splice(nameIndex, 1);
    }
    return newLines;
}

function main(): void {
    const listArguments = process.argv.slice(2);
    if (listArguments.length !== 2)
        throw new Error("Usage: bun listNewFailingTests.ts <end failing tests> <start failing tests>");
    for (const line of listNewFailingTests(readListLines(listArguments[0]), readListLines(listArguments[1])))
        console.log(line);
}

if (import.meta.main)
    main();
