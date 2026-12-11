// test-helpers
import { mkdirSync } from "node:fs";
import { type VerdictRead, type VerdictRecord } from "./readVerdicts.ts";
import { readVerdicts } from "./readVerdictsPart2.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";
import { readParts, type VerdictPart } from "./verdictParts.ts";

export function createVerdict(testname: string, verdict: "keep" | "prune", reason = "r"): VerdictRecord {
    return { file: "a.test.ts", testname, verdict, reason };
}

export function createChunkText(titles: string[]): string {
    return JSON.stringify([{ files: [{ file: "a.test.ts", titles }] }]);
}

// A repo with tests a and b, one chunk, and the part files. Text values stay as they are.
export function createVerdictFolder(parts: Record<string, unknown>): { repoRoot: string; folder: string } {
    const files: Record<string, string> = { "a.test.ts": "test('a', () => one());\ntest('b', () => two());\n", "chunks.json": createChunkText(["a", "b"]) };
    for (const [name, content] of Object.entries(parts))
        files[`verdicts/${name}`] = typeof content === "string" ? content : JSON.stringify(content);
    const repoRoot = createRepo(files);
    mkdirSync(`${repoRoot}/verdicts`, { recursive: true });
    return { repoRoot, folder: `${repoRoot}/verdicts` };
}

export function readFolder(parts: Record<string, unknown>): VerdictRead {
    const { repoRoot, folder } = createVerdictFolder(parts);
    return readVerdicts(repoRoot, folder);
}

export function readOnlyPart(content: unknown): VerdictPart {
    return readParts(createVerdictFolder({ "proposed-0.json": content }).folder)[0]!;
}

export function listBadTests(read: VerdictRead): string[] {
    const lines: string[] = [];
    for (const bad of read.badRecords)
        lines.push(`${bad.part} ${bad.file} ${bad.testname}`);
    return lines.sort();
}

export function formatVerdicts(records: VerdictRecord[]): string[] {
    const lines: string[] = [];
    for (const record of records)
        lines.push(`${record.testname} ${record.verdict} ${record.reason}`);
    return lines.sort();
}
