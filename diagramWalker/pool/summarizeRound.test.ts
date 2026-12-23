import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { summarizeRound } from "./summarizeRound.ts";

function createRepo(): string {
    return mkdtempSync(join(tmpdir(), "summarize-round-"));
}

function writeResultFile(repoFolder: string, walkName: string, outcome: Record<string, string>): void {
    const resultsFolder = join(repoFolder, ".claude_hooks", "debtRatchet", "results");
    mkdirSync(resultsFolder, { recursive: true });
    writeFileSync(join(resultsFolder, `${walkName}.json`), JSON.stringify({ walkName, workType: "comments", filePath: `/r/${walkName}.ts`, ...outcome }));
}

test("test_summarizeRound_counts_the_results_of_one_round_and_lists_a_failed_job", () => {
    const repoFolder = createRepo();
    writeResultFile(repoFolder, "walk1", {});
    writeResultFile(repoFolder, "walk2", { failureReason: "cannot repair" });
    expect(summarizeRound(repoFolder, join(repoFolder, "summary.md"))).toBe("round 1: 2 jobs, 1 done, 1 failed\n  /r/walk2.ts comments: cannot repair");
});

test("test_summarizeRound_second_call_adds_only_the_jobs_after_the_first_call", () => {
    const repoFolder = createRepo();
    const summaryPath = join(repoFolder, "summary.md");
    writeResultFile(repoFolder, "walk1", {});
    summarizeRound(repoFolder, summaryPath);
    writeResultFile(repoFolder, "walk1", {});
    expect(summarizeRound(repoFolder, summaryPath)).toBe("round 1: 1 jobs, 1 done, 0 failed\nround 2: 1 jobs, 1 done, 0 failed");
});

test("test_summarizeRound_prints_a_line_when_no_job_ran", () => {
    const repoFolder = createRepo();
    expect(summarizeRound(repoFolder, join(repoFolder, "summary.md"))).toBe("no job ran");
});

test("test_summarizeRound_prints_at_most_30_lines", () => {
    const repoFolder = createRepo();
    for (let jobNumber = 1; jobNumber <= 35; jobNumber++)
        writeResultFile(repoFolder, `walk${jobNumber}`, { failureReason: "no" });
    const printedLines = summarizeRound(repoFolder, join(repoFolder, "summary.md")).split("\n");
    expect(printedLines.length).toBe(31);
    expect(printedLines[30]).toBe("and 6 more in summary.md");
});
