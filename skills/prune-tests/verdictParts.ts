// Reads the part files of a verdicts folder: the records of the right shape, and the bad entries.
import { readdirSync, readFileSync } from "node:fs";
import type { TestChunk } from "./listTestChunks.ts";
import type { BadRecord, TestName, VerdictRecord } from "./readVerdicts.ts";

export interface VerdictPart {
    name: string;
    records: VerdictRecord[];
    badRecords: BadRecord[];
}

export function formatTestKey(file: string, testname: string): string {
    return JSON.stringify([file, testname]);
}

export function buildBadRecord(part: string, record: unknown, reason: string): BadRecord {
    const fields = record as Partial<TestName> | null | undefined;
    return { part, file: String(fields?.file ?? ""), testname: String(fields?.testname ?? ""), reason };
}

// This parser does not throw. Gives undefined when the text is not one JSON value.
function parseJson(text: string): unknown {
    const parsed = Bun.JSONL.parseChunk(text);
    const isOneValue = parsed.done && parsed.values.length === 1;
    return isOneValue ? parsed.values[0] : undefined;
}

// Empty when the record has each field and a known verdict.
function getShapeFault(record: unknown): string {
    const isObject = record instanceof Object;
    if (!isObject)
        return "record is not an object";
    const fields = record as Record<string, unknown>;
    for (const field of ["file", "testname", "verdict", "reason"]) {
        const isText = typeof fields[field] === "string";
        if (!isText)
            return `field ${field} is missing`;
    }
    const isKnown = ["keep", "prune"].includes(fields.verdict as string);
    return isKnown ? "" : "verdict is not keep or prune";
}

function addRecord(part: VerdictPart, record: unknown): void {
    const fault = getShapeFault(record);
    if (fault === "")
        part.records.push(record as VerdictRecord);
    else
        part.badRecords.push(buildBadRecord(part.name, record, fault));
}

export function readPart(folder: string, name: string): VerdictPart {
    const part: VerdictPart = { name, records: [], badRecords: [] };
    const value = parseJson(readFileSync(`${folder}/${name}`, "utf8"));
    const isArray = Array.isArray(value);
    if (value === undefined)
        part.badRecords.push(buildBadRecord(name, undefined, "file is not valid JSON"));
    else if (!isArray)
        part.badRecords.push(buildBadRecord(name, undefined, "file is not an array"));
    else {
        for (const record of value as unknown[])
            addRecord(part, record);
    }
    return part;
}

// A file with another name has no proposal and no judge behind it.
function readNamedPart(folder: string, name: string): VerdictPart {
    const isPartName = /^(proposed-\d+|verdict-\d+|duplicates)\.json$/.test(name);
    if (isPartName)
        return readPart(folder, name);
    const fault = "file name is not proposed-N.json, verdict-N.json or duplicates.json";
    return { name, records: [], badRecords: [buildBadRecord(name, undefined, fault)] };
}

export function readParts(folder: string): VerdictPart[] {
    const parts: VerdictPart[] = [];
    for (const name of readdirSync(folder).sort()) {
        const isJson = name.endsWith(".json");
        if (isJson)
            parts.push(readNamedPart(folder, name));
    }
    return parts;
}

function listAnsweredKeys(parts: VerdictPart[], partName: string): Set<string> {
    const keys = new Set<string>();
    for (const part of parts) {
        if (part.name !== partName)
            continue;
        for (const record of part.records)
            keys.add(formatTestKey(record.file, record.testname));
    }
    return keys;
}

// The tests of a chunk with no record in the proposed file of the chunk.
export function listUnanswered(chunks: TestChunk[], parts: VerdictPart[]): TestName[] {
    const unanswered: TestName[] = [];
    for (const [index, chunk] of chunks.entries()) {
        const answered = listAnsweredKeys(parts, `proposed-${index}.json`);
        for (const { file, titles } of chunk.files) {
            for (const testname of titles) {
                const isAnswered = answered.has(formatTestKey(file, testname));
                if (!isAnswered)
                    unanswered.push({ file, testname });
            }
        }
    }
    return unanswered;
}
