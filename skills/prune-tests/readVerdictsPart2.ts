import { statSync, readFileSync } from "node:fs";
import { dirname, basename } from "node:path";
import type { TestChunk } from "./listTestChunks.ts";
import { VerdictRead, VerdictRecord, Context, addUsableRecords, listProposedPrunes, readAppliedKeys } from "./readVerdicts.ts";
import { readPart, readParts, listUnanswered } from "./verdictParts.ts";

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
