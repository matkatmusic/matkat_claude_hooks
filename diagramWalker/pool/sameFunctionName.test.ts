import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { getWorkTypeOfLine, WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { addOpenJob, buildFunctionPicksText, createReleaseRepo, readAttentionEntries, executeRelease, readPickFileText, readReleasedJob } from "./releaseWorkTestHelpers.ts";
import { addDebtLine, createQueuedRepo } from "./takeWorkTestHelpers.ts";
import { popNextWork } from "./takeWork.ts";
import { buildTwinLine, getTwoTwinsInOneFile,scanAndSortTwinRepo, setTwinLines } from "./sameFunctionNameTestHelpers.ts";
import { getQueuePath, readJobs, readLines, writeJobs } from "./workFiles.ts";

test("test_a_twin_pair_of_the_real_scan_reaches_two_jobs_and_both_are_renamed", { timeout: 300000 }, () => {
    const repo = scanAndSortTwinRepo();
    const picks: string[] = [];
    for (const [walk, newName] of [["walk1", "getFirstValue"], ["walk2", "getSecondValue"]]) {
        const job = popNextWork(repo, walk, walk, WorkType.SameFunctionName)!;
        assert.match(executeDebtCommand("pool/printWorkInstructions.ts", [repo, walk]).stdout, /:1 getValue/);
        picks.push(JSON.stringify([{ path: job.filePath, oldName: "getValue", newName, line: 1 }]));
    }
    executeRelease(repo, [picks[0], "[]", "none"], "walk1");
    executeRelease(repo, [picks[1], "[]", "none"], "walk2");
    const texts = readFileSync(join(repo, "twinA.ts"), "utf8") + readFileSync(join(repo, "twinB.ts"), "utf8");
    assert.doesNotMatch(texts, /getValue\(/);
});

test("test_two_twins_in_one_file_are_both_renamed_by_one_job", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.SameFunctionName, { "twins.ts": getTwoTwinsInOneFile() });
    const [job] = readJobs(repo);
    const filePath = join(repo, "twins.ts");
    writeJobs(repo, [{ ...job, filePath, lines: [buildTwinLine(filePath, "getValue")], heldPaths: [filePath] }]);
    const picks = [{ path: filePath, oldName: "getValue", newName: "getFirstValue", line: 2 }, { path: filePath, oldName: "getValue", newName: "getSecondValue", line: 8 }];
    executeRelease(repo, [JSON.stringify(picks), "[]", "none"]);
    assert.doesNotMatch(readFileSync(filePath, "utf8"), /getValue\(/);
    assert.doesNotMatch(readAttentionEntries(repo).join("\n"), /still has the name/);
});

test("test_a_refused_python_method_twin_goes_to_needsAttention", { timeout: 120000 }, () => {
    const box = "class Box:\n    def getValue(self):\n        return 1\n\n\ndef readBox(box):\n    return box.getValue()\n";
    const repo = createReleaseRepo(WorkType.SameFunctionName, { "box.py": box, "other.py": "def getValue():\n    return 2\n" });
    const [job] = readJobs(repo);
    const filePath = join(repo, "box.py");
    writeJobs(repo, [{ ...job, filePath, lines: [buildTwinLine(filePath, "getValue")], heldPaths: [filePath] }]);
    executeRelease(repo, [JSON.stringify([{ path: filePath, oldName: "getValue", newName: "getBoxValue", line: 2 }]), "[]", "none"]);
    assert.equal(readFileSync(filePath, "utf8"), box);
    assert.match(readAttentionEntries(repo).join("\n"), /box\.py.*still has the name `getValue`/);
});

test("test_a_gone_file_in_the_sameFunctionName_queue_is_dropped_and_gives_no_job", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.SameFunctionName, queued.aPath);
    rmSync(queued.aPath);
    assert.equal(popNextWork(queued.repo, "walk1", "chat1", WorkType.SameFunctionName), undefined);
    assert.deepEqual(readLines(getQueuePath(queued.repo, WorkType.SameFunctionName)), []);
});

test("test_getWorkTypeOfLine_gives_sameFunctionName_for_a_twin_line",() => {
    assert.equal(getWorkTypeOfLine(buildTwinLine("/repo/a.ts")), WorkType.SameFunctionName);
});

test("test_popNextWork_gives_no_functionName_job_while_a_sameFunctionName_job_is_open", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.SameFunctionName, queued.aPath);
    addDebtLine(queued, WorkType.FunctionName, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.SameFunctionName);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.FunctionName), undefined);
});

test("test_releaseWork_applies_the_picks_of_a_sameFunctionName_job", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.SameFunctionName);
    setTwinLines(repo, "get_user_name");
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    assert.equal(readPickFileText(repo).includes("getUserName"), true);
    assert.equal(readReleasedJob(repo).isReleased, true);
});

test("test_two_jobs_rename_both_twins_and_the_importer_of_one_twin_follows_only_that_twin", { timeout: 120000 }, () => {
    const twin = "export function get_value(): number {\n    return 1;\n}\n";
    const useOfB = 'import { get_value } from "./twinB.ts";\nexport const total = get_value();\n';
    const repo = createReleaseRepo(WorkType.SameFunctionName, { "twinA.ts": twin, "twinB.ts": twin, "useB.ts": useOfB });
    addOpenJob(repo, "walk2", "twinB.ts");
    setTwinLines(repo, "get_value");
    const buildPicks = (file: string, newName: string) => JSON.stringify([{ path: join(repo, file), oldName: "get_value", newName, line: 1 }]);
    // The first release only stores its pick. The last release applies both.
    executeRelease(repo, [buildPicks("twinA.ts", "getFirstValue"), "[]", "none"], "walk1");
    assert.equal(executeDebtCommand("pool/checkJob.ts", [repo, "walk2", "none"]).stdout.trim(), "");
    executeRelease(repo, [buildPicks("twinB.ts", "getSecondValue"), "[]", "none"], "walk2");
    assert.match(readFileSync(join(repo, "twinA.ts"), "utf8"), /getFirstValue/);
    assert.match(readFileSync(join(repo, "twinB.ts"), "utf8"), /getSecondValue/);
    assert.equal(readFileSync(join(repo, "useB.ts"), "utf8"), useOfB.replaceAll("get_value", "getSecondValue"));
});

test("test_a_twin_with_no_rename_goes_to_needsAttention_with_both_places", { timeout: 120000 }, () => {
    const twin = "export function get_value(): number {\n    return 1;\n}\n";
    const repo = createReleaseRepo(WorkType.SameFunctionName, { "twinA.ts": twin, "twinB.ts": twin });
    const [job] = readJobs(repo);
    const filePath = join(repo, "twinA.ts");
    const line = `${filePath}: Two functions have the name \`get_value\`. The other is at twinB.ts:1. Give this function a name that no other function has.`;
    writeJobs(repo, [{ ...job, filePath, lines: [line], heldPaths: [filePath] }]);
    executeRelease(repo, ["[]", "[]", "none"]);
    assert.match(readAttentionEntries(repo).join("\n"), /twinA\.ts.*still has the name `get_value`: twinA\.ts:1 and twinB\.ts:1/);
});

test("test_checkJob_gives_no_failure_for_the_debt_of_a_sameFunctionName_job", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.SameFunctionName);
    const run = executeDebtCommand("pool/checkJob.ts", [repo, "walk1", "none"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout.trim(), "");
});

test("test_printWorkInstructions_gives_a_sameFunctionName_job_the_facts_of_its_lines", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.SameFunctionName);
    const [job] = readJobs(repo);
    writeJobs(repo, [{ ...job, lines: [buildTwinLine(join(repo, "a_b.ts"))] }]);
    const run = executeDebtCommand("pool/printWorkInstructions.ts", [repo, "walk1"]);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /a_b\.ts:1 get_user_name/);
    assert.match(run.stdout, /callers:/);
    assert.match(run.stdout, /The other is at twin\.ts:1/);
    assert.doesNotMatch(run.stdout, /\{(nameFacts|functionVerbs|checkNameProgram)\}/);
});
