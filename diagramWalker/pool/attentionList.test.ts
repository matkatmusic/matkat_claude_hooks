import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { addAttentionLines, filterAttentionLines } from "./attentionList.ts";
import { getPoolFolder, readLines, writeJobs } from "./workFiles.ts";

test("test_start_removes_the_results_and_the_round_summary_of_an_older_run", () => {
    // An older run left a result file and a summary file.
    const repoFolder = mkdtempSync(join(tmpdir(), "attentionList-"));
    const resultsFolder = join(getPoolFolder(repoFolder), "results");
    mkdirSync(resultsFolder, { recursive: true });
    writeFileSync(join(resultsFolder, "old-walk.json"), "{}");
    writeFileSync(join(getPoolFolder(repoFolder), "summary.md"), "round 1: 1 jobs\n");
    execFileSync("bun", [join(import.meta.dir, "attentionList.ts"), "start", repoFolder]);
    expect(existsSync(resultsFolder)).toBe(false);
    expect(existsSync(join(getPoolFolder(repoFolder), "summary.md"))).toBe(false);
});

test("test_leaveOut_removes_each_line_of_a_listed_file_and_type", () => {
    // Start an empty list.
    const repoFolder = mkdtempSync(join(tmpdir(), "attentionList-"));
    execFileSync("bun", [join(import.meta.dir, "attentionList.ts"), "start", repoFolder]);
    // Add one missing-test line of a.ts.
    addAttentionLines(repoFolder, ["/a.ts: missing test"], "reason");
    // Both lines of that file and type go away. The line of another file stays.
    const debtLines = ["/a.ts: missing test", "/a.ts: missing test", "/b.ts: missing test"];
    expect(filterAttentionLines(repoFolder, debtLines)).toEqual(["/b.ts: missing test"]);
});

test("test_leaveOut_removes_a_long_file_line_with_a_new_count", () => {
    // Start an empty list.
    const repoFolder = mkdtempSync(join(tmpdir(), "attentionList-"));
    execFileSync("bun", [join(import.meta.dir, "attentionList.ts"), "start", repoFolder]);
    // Add a long-file line, then filter the same file with another line count.
    addAttentionLines(repoFolder, ["/a.ts: 400 lines, the limit is 300"], "reason");
    expect(filterAttentionLines(repoFolder, ["/a.ts: 350 lines, the limit is 300"])).toEqual([]);
});

test("test_leaveOut_keeps_another_type_of_the_same_file", () => {
    // Start an empty list.
    const repoFolder = mkdtempSync(join(tmpdir(), "attentionList-"));
    execFileSync("bun", [join(import.meta.dir, "attentionList.ts"), "start", repoFolder]);
    // A listed long file does not hide its missing test.
    addAttentionLines(repoFolder, ["/a.ts: 400 lines, the limit is 300"], "reason");
    expect(filterAttentionLines(repoFolder, ["/a.ts: missing test"])).toEqual(["/a.ts: missing test"]);
});

test("test_add_keeps_one_entry_for_a_repeated_line", () => {
    // Start an empty list.
    const repoFolder = mkdtempSync(join(tmpdir(), "attentionList-"));
    execFileSync("bun", [join(import.meta.dir, "attentionList.ts"), "start", repoFolder]);
    // Add the same line two times in one call, then one more time.
    addAttentionLines(repoFolder, ["/a.ts: missing test", "/a.ts: missing test"], "first");
    addAttentionLines(repoFolder, ["/a.ts: missing test"], "second");
    // expect(readLines(join(getPoolFolder(repoFolder), "needsAttention.txt"))).toEqual(["/a.ts\tmissingTest\tfirst"]);
    expect(readLines(join(getPoolFolder(repoFolder), "needsAttention.txt"))).toEqual(["/a.ts\ttestDebt\tfirst"]);
});

test("test_add_keys_a_line_by_the_given_type", () => {
    // Start an empty list.
    const repoFolder = mkdtempSync(join(tmpdir(), "attentionList-"));
    execFileSync("bun", [join(import.meta.dir, "attentionList.ts"), "start", repoFolder]);
    // The line text gives another type than the given one.
    addAttentionLines(repoFolder, ["/a.test.ts: adds two numbers"], "reason", WorkType.FailingTest);
    expect(readLines(join(getPoolFolder(repoFolder), "needsAttention.txt"))).toEqual(["/a.test.ts\tfailingTest\treason"]);
});

test("test_addTried_lists_only_the_debt_that_had_a_job", () => {
    // A job of the last round held one of the two debt lines.
    const repoFolder = mkdtempSync(join(tmpdir(), "attentionList-"));
    const attentionListProgram = join(import.meta.dir, "attentionList.ts");
    execFileSync("bun", [attentionListProgram, "start", repoFolder]);
    writeJobs(repoFolder, [{ walkName: "walk1", chatName: "chat1", workType: WorkType.FileName, filePath: "/a.ts", lines: ["/a.ts: bad file name"], heldPaths: [], sentAtSeconds: 0, isReleased: true }]);
    execFileSync("bun", [attentionListProgram, "addTried", repoFolder, "/a.ts: bad file name\n/b.ts: missing test"]);
    expect(readLines(join(getPoolFolder(repoFolder), "needsAttention.txt"))).toEqual(["/a.ts\tfileName\tstill there after a retry"]);
});

test("test_start_empties_the_refused_picks", () => {
    // A refusal of an earlier run is in the pool folder.
    const repoFolder = mkdtempSync(join(tmpdir(), "attentionList-"));
    const attentionListProgram = join(import.meta.dir, "attentionList.ts");
    execFileSync("bun", [attentionListProgram, "start", repoFolder]);
    writeFileSync(join(getPoolFolder(repoFolder), "refusedPicks.json"), JSON.stringify({ "/a.ts": ["refusal"] }));
    // A second start leaves no refusal.
    execFileSync("bun", [attentionListProgram, "start", repoFolder]);
    expect(JSON.parse(readFileSync(join(getPoolFolder(repoFolder), "refusedPicks.json"), "utf8"))).toEqual({});
});

test("test_start_empties_the_list", () => {
    // Start a list and add one line.
    const repoFolder = mkdtempSync(join(tmpdir(), "attentionList-"));
    const attentionListProgram = join(import.meta.dir, "attentionList.ts");
    execFileSync("bun", [attentionListProgram, "start", repoFolder]);
    execFileSync("bun", [attentionListProgram, "add", repoFolder, "/a.ts: missing test"]);
    // A second start leaves no entry.
    execFileSync("bun", [attentionListProgram, "start", repoFolder]);
    expect(readLines(join(getPoolFolder(repoFolder), "needsAttention.txt"))).toEqual([]);
});
