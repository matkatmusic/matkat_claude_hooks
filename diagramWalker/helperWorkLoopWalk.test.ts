import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { WorkType } from "../skills/clear-debt-ratchet/workTypes.ts";
import { createJob, createJobRepo, storeJobs } from "./pool/checkJobTestHelpers.ts";

const CLEAN_TEXT = "export function getOne(): number {\n    return 1;\n}\n";
const DIRTY_TEXT = "export let counter = 0;\nexport let total = 0;\n";

function executeWalker(repo: string, words: string[]): string {
    const environment: NodeJS.ProcessEnv = { ...process.env, CLAUDE_CODE_SESSION_ID: "helper-work-loop-test" };
    delete environment.CLAUDE_HOOKS_WALKER_INLINE_LIMIT;
    const run = spawnSync("bun", [join(import.meta.dirname, "walkDiagram.ts"), ...words], { cwd: repo, encoding: "utf8", env: environment });
    assert.equal(run.status, 0, run.stderr);
    const [rootState] = JSON.parse(readFileSync(join(repo, ".claude_hooks", "diagramWalker", "walk1-run.json"), "utf8"));
    return rootState.currentBlock;
}

// A real run makes the 'needs attention' list before its first job.
function createPoolRunRepo(fileText: string): string {
    const repo = createJobRepo({ "a.ts": fileText });
    const run = spawnSync("bun", [join(import.meta.dirname, "pool", "attentionList.ts"), "start", repo], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return repo;
}

function createWalkRepo(fileText: string): string {
    const repo = createPoolRunRepo(fileText);
    const job = createJob(repo, "a.ts", WorkType.TopLevelFileDebt);
    storeJobs(repo, { ...job, lines: [`${job.filePath}: No global variables`] });
    return repo;
}

function startWalk(repo: string): string {
    const diagramPath = join(import.meta.dirname, "diagrams", "debtRatchet", "helperWorkLoop.mmd");
    return executeWalker(repo, ["start", diagramPath, "walk1", `repoFolder=${repo}`, "walkName=walk1"]);
}

function finishWork(repo: string, jobFailureReason: string): string {
    const values = JSON.stringify({ fileNamePicks: "[]", functionNamePicks: "[]", jobFailureReason });
    return executeWalker(repo, ["next", "walk1", "B_NEW_35", `values=${values}`]);
}

function finishRepair(repo: string): string {
    return executeWalker(repo, ["next", "walk1", "B_REPAIR_JOB", `values=${JSON.stringify({ jobFailureReason: "none" })}`]);
}

function readFailureReason(repo: string): string | undefined {
    const resultPath = join(repo, ".claude_hooks", "debtRatchet", "results", "walk1.json");
    assert.ok(existsSync(resultPath), "no result file");
    return JSON.parse(readFileSync(resultPath, "utf8")).failureReason;
}

test("test_a_job_that_passes_the_check_ends_at_once", { timeout: 120000 }, () => {
    const repo = createWalkRepo(CLEAN_TEXT);
    assert.equal(startWalk(repo), "B_NEW_35");
    assert.equal(finishWork(repo, "none"), "B_NEW_1");
    assert.equal(readFailureReason(repo), undefined);
});

test("test_a_job_that_fails_the_check_passes_after_a_repair", { timeout: 120000 }, () => {
    const repo = createWalkRepo(DIRTY_TEXT);
    startWalk(repo);
    assert.equal(finishWork(repo, "none"), "B_REPAIR_JOB");
    writeFileSync(join(repo, "a.ts"), CLEAN_TEXT);
    assert.equal(finishRepair(repo), "B_NEW_1");
    assert.equal(readFailureReason(repo), undefined);
});

test("test_a_job_that_fails_the_check_3_times_ends_with_its_failures", { timeout: 120000 }, () => {
    const repo = createWalkRepo(DIRTY_TEXT);
    startWalk(repo);
    assert.equal(finishWork(repo, "none"), "B_REPAIR_JOB");
    assert.equal(finishRepair(repo), "B_REPAIR_JOB");
    assert.equal(finishRepair(repo), "B_NEW_1");
    assert.match(String(readFailureReason(repo)), /a\.ts: No global variables/);
});

test("test_a_repair_that_hands_back_a_reason_ends_with_that_reason", { timeout: 120000 }, () => {
    const repo = createWalkRepo(DIRTY_TEXT);
    startWalk(repo);
    finishWork(repo, "none");
    const values = JSON.stringify({ jobFailureReason: "cannot repair it" });
    assert.equal(executeWalker(repo, ["next", "walk1", "B_REPAIR_JOB", `values=${values}`]), "B_NEW_1");
    assert.equal(readFailureReason(repo), "cannot repair it");
});

test("test_a_job_with_a_reason_ends_with_no_repair", { timeout: 120000 }, () => {
    const repo = createWalkRepo(DIRTY_TEXT);
    startWalk(repo);
    assert.equal(finishWork(repo, "cannot do it"), "B_NEW_1");
    assert.equal(readFailureReason(repo), "cannot do it");
});

test("test_a_walk_with_no_work_ends", { timeout: 120000 }, () => {
    const repo = createPoolRunRepo(CLEAN_TEXT);
    storeJobs(repo);
    assert.equal(startWalk(repo), "B_NEW_1");
});
