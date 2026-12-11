// Turns tests off: puts the comment mark on the listed lines. No line is added or removed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { LineRange, PruneRecord } from "./writePruneList.ts";

function listRecordsByFile(records: PruneRecord[]): Map<string, PruneRecord[]> {
    const recordsByFile = new Map<string, PruneRecord[]>();
    for (const record of records) {
        const fileRecords = recordsByFile.get(record.file) ?? [];
        fileRecords.push(record);
        recordsByFile.set(record.file, fileRecords);
    }
    return recordsByFile;
}

// A last newline gives an empty last piece, which is not a line.
function countSourceLines(sourceLines: string[]): number {
    const hasLastNewline = sourceLines[sourceLines.length - 1] === "";
    return hasLastNewline ? sourceLines.length - 1 : sourceLines.length;
}

function assertRangeMatches(file: string, sourceLines: string[], range: LineRange): void {
    const isAfterStart = range.start >= 1 && range.start <= range.end;
    const isInFile = isAfterStart && range.end <= countSourceLines(sourceLines);
    if (!isInFile)
        throw new Error(`${file}: range ${range.start}-${range.end} is outside the file`);
    const isSameText = sourceLines[range.start - 1].trim().startsWith(range.textStart);
    if (!isSameText)
        throw new Error(`${file}: line ${range.start} does not start with ${range.textStart}`);
}

function addMarkedLines(markedLines: Set<number>, file: string, sourceLines: string[], range: LineRange): void {
    assertRangeMatches(file, sourceLines, range);
    for (let line = range.start; line <= range.end; line++) {
        const isMarked = markedLines.has(line);
        if (isMarked)
            throw new Error(`${file}: two ranges hold line ${line}`);
        const isCommented = sourceLines[line - 1].startsWith("//");
        if (isCommented)
            throw new Error(`${file}: line ${line} is already commented out`);
        markedLines.add(line);
    }
}

function buildPrunedText(filePath: string, file: string, records: PruneRecord[]): string {
    const sourceLines = readFileSync(filePath, "utf8").split("\n");
    const markedLines = new Set<number>();
    for (const record of records) {
        for (const range of record.lines)
            addMarkedLines(markedLines, file, sourceLines, range);
    }
    const prunedLines = [...sourceLines];
    for (const line of markedLines) {
        const isEmpty = sourceLines[line - 1].trim() === "";
        const mark = isEmpty ? "//" : "// ";
        prunedLines[line - 1] = `${mark}${sourceLines[line - 1]}`;
    }
    return prunedLines.join("\n");
}

// All files are checked before the first write.
export function applyPruneList(repoRoot: string, records: PruneRecord[]): number {
    const prunedTexts = new Map<string, string>();
    for (const [file, fileRecords] of listRecordsByFile(records)) {
        const filePath = `${repoRoot}/${file}`;
        prunedTexts.set(filePath, buildPrunedText(filePath, file, fileRecords));
    }
    for (const [filePath, text] of prunedTexts)
        writeFileSync(filePath, text);
    return prunedTexts.size;
}

// The tests that are off now. A later run of the same folder skips their records.
function addAppliedRecords(pruneListPath: string, records: PruneRecord[]): void {
    const appliedPath = `${dirname(pruneListPath)}/applied.json`;
    const hasEarlier = existsSync(appliedPath);
    const earlier: PruneRecord[] = hasEarlier ? JSON.parse(readFileSync(appliedPath, "utf8")) : [];
    writeFileSync(appliedPath, `${JSON.stringify([...earlier, ...records], undefined, 4)}\n`);
}

function main(): void {
    const [pruneListPath] = process.argv.slice(2);
    const records: PruneRecord[] = JSON.parse(readFileSync(pruneListPath, "utf8"));
    const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
    const fileCount = applyPruneList(repoRoot, records);
    addAppliedRecords(pruneListPath, records);
    for (const record of records)
        console.log(`${record.file} | ${record.testname} | ${record.reason}`);
    console.log(`turned off ${records.length} tests in ${fileCount} files`);
}

if (import.meta.main) {
    main();
}
