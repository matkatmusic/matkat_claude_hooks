// test-helpers Builds a repo folder with result files for summarizeRound.ts.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function createRepo(): string {
    return mkdtempSync(join(tmpdir(), "summarize-round-"));
}

export function writeResultFile(repoFolder: string, walkName: string, outcome: Record<string, string>): void {
    const resultsFolder = join(repoFolder, ".claude_hooks", "debtRatchet", "results");
    mkdirSync(resultsFolder, { recursive: true });
    writeFileSync(join(resultsFolder, `${walkName}.json`), JSON.stringify({ walkName, workType: "comments", filePath: `/r/${walkName}.ts`, ...outcome }));
}
