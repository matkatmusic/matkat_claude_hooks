// Sums the tokens of a transcript and its subagent and workflow files.

import { readFile } from "node:fs/promises";
import { findSidechainPaths } from "./sidechainPaths.ts";

export interface Tokens { in: number; out: number }

interface TranscriptUsage {
    input_tokens?: number;
    output_tokens?: number;
    cache_creation_input_tokens?: number;
    cache_read_input_tokens?: number;
}

interface TranscriptMessage {
    id?: string;
    usage?: TranscriptUsage;
}

async function readTranscriptText(path: string): Promise<string | undefined> {
    try {
        return await readFile(path, "utf8");
    }
    catch {
        return undefined;
    }
}

function parseMessage(line: string): TranscriptMessage | undefined {
    try {
        return JSON.parse(line)?.message;
    }
    catch {
        return undefined;
    }
}

function getUnseenUsage(message: TranscriptMessage | undefined, seenIds: Set<string>): TranscriptUsage | undefined {
    const usage = message?.usage;
    const messageId = message?.id;
    const hasNoUsage = !usage;
    if (hasNoUsage)
        return undefined;
    const hasNoId = !messageId;
    if (hasNoId)
        return undefined;
    const isAlreadySeen = seenIds.has(messageId);
    if (isAlreadySeen)
        return undefined;
    seenIds.add(messageId);
    return usage;
}

function addUsageToTotals(usage: TranscriptUsage, totals: Tokens): void {
    totals.in +=
        (usage.input_tokens ?? 0) +
        (usage.cache_creation_input_tokens ?? 0) +
        (usage.cache_read_input_tokens ?? 0);
    totals.out += usage.output_tokens ?? 0;
}

function addLinesToTotals(body: string, seenIds: Set<string>, totals: Tokens): void {
    for (const line of body.split("\n")) {
        const message = parseMessage(line);
        const usage = getUnseenUsage(message, seenIds);
        if (usage)
            addUsageToTotals(usage, totals);
    }
}

async function addSidechainLinesToTotals(transcriptPath: string, scratchRoot: string, seenIds: Set<string>, totals: Tokens): Promise<void> {
    for (const path of await findSidechainPaths(transcriptPath, scratchRoot)) {
        const body = await readTranscriptText(path);
        if (body !== undefined)
            addLinesToTotals(body, seenIds, totals);
    }
}

// Re-sums the whole transcript each time, so a race with the last write self-corrects next Stop.
export async function countTranscriptTokens(
    transcriptPath: string | undefined,
    scratchRoot: string,
): Promise<Tokens | undefined> {
    if (!transcriptPath)
        return undefined;
    const text = await readTranscriptText(transcriptPath);
    if (text === undefined)
        return undefined;
    // Claude Code re-logs a completed message more than once while streaming, same id, same usage each time.
    const seenIds = new Set<string>();
    const totals: Tokens = { in: 0, out: 0 };
    addLinesToTotals(text, seenIds, totals);
    await addSidechainLinesToTotals(transcriptPath, scratchRoot, seenIds, totals);
    return totals;
}
