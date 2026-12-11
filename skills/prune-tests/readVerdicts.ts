// Reads the verdicts folder of one run, or one checked file. A bad record is listed and not used.
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname } from "node:path";
import type { TestChunk } from "./listTestChunks.ts";
import { listTestsInFile } from "./listTests.ts";
import { buildBadRecord, formatTestKey, listUnanswered, readPart, readParts, type VerdictPart } from "./verdictParts.ts";

export interface TestName {
    file: string;
    testname: string;
}

export interface VerdictRecord extends TestName {
    verdict: "keep" | "prune";
    reason: string;
}

export interface BadRecord extends TestName {
    part: string;
    reason: string;
}

export interface VerdictRead {
    records: VerdictRecord[];
    badRecords: BadRecord[];
    // Proposed prunes that no judge wrote down.
    unjudged: VerdictRecord[];
    unanswered: TestName[];
}

interface Context {
    repoRoot: string;
    titles: Map<string, Set<string> | undefined>;
    // Undefined for one checked file: no judge has to pair with a proposal.
    proposedPrunes: Set<string> | undefined;
    applied: Set<string>;
}

function listTitles(repoRoot: string, file: string): Set<string> {
    const titles = new Set<string>();
    for (const test of listTestsInFile(repoRoot, file).tests)
        titles.add(test.title);
    return titles;
}

// Undefined when the file does not exist.
function readTitles(context: Context, file: string): Set<string> | undefined {
    const isRead = context.titles.has(file);
    if (isRead)
        return context.titles.get(file);
    const status = statSync(`${context.repoRoot}/${file}`, { throwIfNoEntry: false });
    const isFile = status?.isFile();
    const titles = isFile ? listTitles(context.repoRoot, file) : undefined;
    context.titles.set(file, titles);
    return titles;
}

function readAppliedKeys(verdictsFolder: string): Set<string> {
    const appliedPath = `${verdictsFolder}/../applied.json`;
    const keys = new Set<string>();
    const hasApplied = existsSync(appliedPath);
    if (!hasApplied)
        return keys;
    const records: TestName[] = JSON.parse(readFileSync(appliedPath, "utf8"));
    for (const record of records)
        keys.add(formatTestKey(record.file, record.testname));
    return keys;
}

function listProposedPrunes(parts: VerdictPart[]): Set<string> {
    const prunes = new Set<string>();
    for (const part of parts) {
        for (const record of part.records) {
            const key = JSON.stringify([part.name, record.file, record.testname]);
            if (record.verdict === "prune")
                prunes.add(key);
        }
    }
    return prunes;
}

// Empty when the record can be used.
function getRecordFault(context: Context, partName: string, record: VerdictRecord): string {
    const titles = readTitles(context, record.file);
    if (titles === undefined)
        return "the file does not exist";
    const hasTitle = titles.has(record.testname);
    if (!hasTitle)
        return "no test in the file has this title";
    return getPairFault(context, partName, record);
}

// Empty when a judge record has its proposal behind it.
function getPairFault(context: Context, partName: string, record: VerdictRecord): string {
    if (context.proposedPrunes === undefined)
        return "";
    const isJudgePart = partName.startsWith("verdict-");
    if (!isJudgePart)
        return "";
    const proposalKey =JSON.stringify([partName.replace("verdict-", "proposed-"), record.file, record.testname]);
    const isProposed = context.proposedPrunes.has(proposalKey);
    return isProposed ? "" : "the proposed file of this chunk did not propose it for pruning";
}

function isTurnedOff(context: Context, record: VerdictRecord): boolean {
    const isApplied = context.applied.has(formatTestKey(record.file, record.testname));
    if (!isApplied)
        return false;
    const titles = readTitles(context, record.file);
    return !titles?.has(record.testname);
}

// A record of a test that this run turned off is done: not used and not bad.
function addUsableRecords(context: Context, part: VerdictPart, used: Map<string, VerdictRecord>, badRecords: BadRecord[]): void {
    for (const record of part.records) {
        const isDone = isTurnedOff(context, record);
        if (isDone)
            continue;
        const fault = getRecordFault(context, part.name, record);
        if (fault === "")
            used.set(formatTestKey(record.file, record.testname), record);
        else
            badRecords.push(buildBadRecord(part.name, record, fault));
    }
}

// A prune of a proposal counts only when a judge writes it again.
function addFinalRecords(read: VerdictRead, proposed: Map<string, VerdictRecord>, judged: Map<string, VerdictRecord>): void {
    const finalRecords = new Map<string, VerdictRecord>();
    for (const [key, record] of proposed) {
        if (record.verdict === "keep")
            finalRecords.set(key, record);
    }
    for (const [key, record] of judged)
        finalRecords.set(key, record);
    read.records = [...finalRecords.values()];
    for (const [key, record] of proposed) {
        const isFinal = finalRecords.has(key);
        if (!isFinal)
            read.unjudged.push(record);
    }
}

// A list that a person checked: each record is used as it is.
function readCheckedFile(repoRoot: string, filePath: string): VerdictRead {
    const part = readPart(dirname(filePath), basename(filePath));
    const context: Context = { repoRoot, titles: new Map(), proposedPrunes: undefined, applied: new Set() };
    const used = new Map<string, VerdictRecord>();
    const badRecords = [...part.badRecords];
    addUsableRecords(context, part, used, badRecords);
    return { records: [...used.values()], badRecords, unjudged: [], unanswered: [] };
}

export function readVerdicts(repoRoot: string, verdictsFolder: string): VerdictRead {
    const isOneFile = statSync(verdictsFolder).isFile();
    if (isOneFile)
        return readCheckedFile(repoRoot, verdictsFolder);
    return readVerdictsFolder(repoRoot, verdictsFolder);
}

function readVerdictsFolder(repoRoot: string, verdictsFolder: string): VerdictRead {
    const chunks: TestChunk[] = JSON.parse(readFileSync(`${verdictsFolder}/../chunks.json`, "utf8"));
    const parts = readParts(verdictsFolder);
    const context: Context = { repoRoot, titles: new Map(), proposedPrunes: listProposedPrunes(parts), applied: readAppliedKeys(verdictsFolder) };
    const read: VerdictRead = { records: [], badRecords: [], unjudged: [], unanswered: listUnanswered(chunks, parts) };
    const proposed = new Map<string, VerdictRecord>();
    const judged = new Map<string, VerdictRecord>();
    for (const part of parts) {
        const isProposal = part.name.startsWith("proposed-");
        read.badRecords.push(...part.badRecords);
        addUsableRecords(context, part, isProposal ? proposed : judged, read.badRecords);
    }
    addFinalRecords(read, proposed, judged);
    return read;
}
