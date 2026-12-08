// Sums the tokens of a transcript and its subagent and workflow files.

import { readdir, readFile } from "node:fs/promises";

async function listDir(dir: string): Promise<string[]> {
    try {
        const names = await readdir(dir);
        const paths: string[] = [];
        for (let i = 0; i < names.length; i++)
            paths.push(`${dir}/${names[i]}`);
        return paths;
    }
    catch {
        return [];
    }
}

// Workflow agents write only under the scratchpad; the durable subagents/ folder misses them.
async function listClaudeScratchRoots(scratchRoot: string): Promise<string[]> {
    const scratchEntries = await listDir(scratchRoot);
    const scratchRoots: string[] = [];
    for (let i = 0; i < scratchEntries.length; i++) {
        const isClaudeRoot = scratchEntries[i].includes("/claude-");
        if (isClaudeRoot)
            scratchRoots.push(scratchEntries[i]);
    }
    return scratchRoots;
}

function buildSidechainDirs(transcriptPath: string, claudeScratchRoots: string[]): string[] {
    const sessionDir = transcriptPath.replace(/\.jsonl$/, "");
    const sessionId = sessionDir.slice(sessionDir.lastIndexOf("/") + 1);
    const projectDir = transcriptPath.slice(0, transcriptPath.lastIndexOf("/"));
    const projectName = projectDir.slice(projectDir.lastIndexOf("/") + 1);
    const dirs = [`${sessionDir}/subagents`];
    for (let i = 0; i < claudeScratchRoots.length; i++)
        dirs.push(`${claudeScratchRoots[i]}/${projectName}/${sessionId}/tasks`);
    return dirs;
}

function filterSidechainFiles(allPaths: string[]): string[] {
    const sidechainFiles: string[] = [];
    for (let i = 0; i < allPaths.length; i++) {
        const isJsonl = allPaths[i].endsWith(".jsonl");
        const isOutput = allPaths[i].endsWith(".output");
        const isSidechainFile = isJsonl || isOutput;
        if (isSidechainFile)
            sidechainFiles.push(allPaths[i]);
    }
    return sidechainFiles;
}

// Subagent and workflow tokens never reach the parent transcript, so gather their own files.
export async function findSidechainPaths(
    transcriptPath: string,
    scratchRoot: string,
): Promise<string[]> {
    const claudeScratchRoots = await listClaudeScratchRoots(scratchRoot);
    const dirs = buildSidechainDirs(transcriptPath, claudeScratchRoots);
    const listings: Promise<string[]>[] = [];
    for (let i = 0; i < dirs.length; i++)
        listings.push(listDir(dirs[i]));
    const listed = await Promise.all(listings);
    return filterSidechainFiles(listed.flat());
}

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
