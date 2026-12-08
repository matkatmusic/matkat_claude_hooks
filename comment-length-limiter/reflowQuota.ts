// Session quota: one fixed flagged comment per file unblocks its existing debt. Tracked by line text, not number.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function getSessionFixQuota(): number {
    return 1;
}

function getDefaultQuotaDir(): string {
    return join(process.env.HOME ?? "", ".claude", "comment-quota");
}

export interface OverCapFile { path: string; lines: number[] }
interface QuotaEntry { baseline: string[]; satisfied: boolean }
interface QuotaState { [path: string]: QuotaEntry }
interface LineText { line: number; text: string }

function readTrimmedLineTexts(path: string, lines: number[]): LineText[] {
    const fileLines = readFileSync(path, "utf8").split("\n");
    const lineTexts: LineText[] = [];
    for (const line of lines) {
        const text = (fileLines[line - 1] ?? "").trim();
        lineTexts.push({ line, text });
    }
    return lineTexts;
}

function collectTexts(lineTexts: LineText[]): string[] {
    const texts: string[] = [];
    for (const { text } of lineTexts) {
        texts.push(text);
    }
    return texts;
}

function collectLineNumbers(lineTexts: LineText[]): number[] {
    const lineNumbers: number[] = [];
    for (const { line } of lineTexts) {
        lineNumbers.push(line);
    }
    return lineNumbers;
}

function countFixedBaselineTexts(baseline: string[], currentTexts: string[]): number {
    let fixedCount = 0;
    for (const text of baseline) {
        const isStillPresent = currentTexts.includes(text);
        if (!isStillPresent) {
            fixedCount++;
        }
    }
    return fixedCount;
}

function collectLinesAbsentFromBaseline(current: LineText[], baseline: string[]): number[] {
    const newLines: number[] = [];
    for (const { line, text } of current) {
        const isInBaseline = baseline.includes(text);
        if (!isInBaseline) {
            newLines.push(line);
        }
    }
    return newLines;
}

function loadQuotaState(statePath: string): QuotaState {
    try {
        return JSON.parse(readFileSync(statePath, "utf8"));
    }
    catch {
        return {};
    }
}

// The baseline is frozen at first sighting: new offenders must never become "existing debt".
function filterBlockingLines(entry: QuotaEntry, current: LineText[]): number[] {
    const currentTexts = collectTexts(current);
    const fixedCount = countFixedBaselineTexts(entry.baseline, currentTexts);
    if (!entry.satisfied) {
        const sessionFixQuota = getSessionFixQuota();
        if (fixedCount >= sessionFixQuota) {
            entry.satisfied = true;
        }
    }
    if (!entry.satisfied)
        return collectLineNumbers(current);
    return collectLinesAbsentFromBaseline(current, entry.baseline);
}

function filterBlockingFile(state: QuotaState, { path, lines }: OverCapFile): OverCapFile[] {
    const current = readTrimmedLineTexts(path, lines);
    const entry = state[path];
    if (!entry) {
        state[path] = { baseline: collectTexts(current), satisfied: false };
        return [{ path, lines }];
    }
    const blockingLines = filterBlockingLines(entry, current);
    if (blockingLines.length === 0)
        return [];
    return [{ path, lines: blockingLines }];
}

// Returns the files/lines that should still block; quota-satisfied existing debt is dropped entirely.
export function applyQuota(sessionId: string, files: OverCapFile[], quotaDir = getDefaultQuotaDir()): OverCapFile[] {
    mkdirSync(quotaDir, { recursive: true });
    const statePath = join(quotaDir, `${sessionId}.json`);
    const state = loadQuotaState(statePath);
    const blocking: OverCapFile[] = [];
    for (const file of files) {
        blocking.push(...filterBlockingFile(state, file));
    }
    writeFileSync(statePath, JSON.stringify(state));
    return blocking;
}
