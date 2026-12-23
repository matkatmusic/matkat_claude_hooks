// A helper can move or remove a file between the listing and the read.
import { test } from "bun:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { getWalkerLogPath } from "../walkerLog.ts";
import { listNameFacts } from "./listNameFacts.ts";
import { join } from "node:path";
import { createFolder, listGonePaths, listPythonImporters } from "./goneFilesTestHelpers.ts";
import { buildImporterMap } from "../../skills/clear-debt-ratchet/importerMap.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { createJob, createJobRepo, executeJobCheck, storeJobs } from "./checkJobTestHelpers.ts";
import { addDebtLine, addRepoFile, createQueuedRepo, readAllQueuedLines } from "./takeWorkTestHelpers.ts";
import { popNextWork, selectNextWork } from "./takeWork.ts";
import { storeNamePicks } from "./releaseWork.ts";
import type { NamePicks } from "./workFiles.ts";

test("test_popNextWork_drops_and_logs_a_queued_file_that_is_gone", () => {
    const queuedRepo = createQueuedRepo();
    const gonePath = addRepoFile(queuedRepo, "gone.ts", "");
    addDebtLine(queuedRepo, WorkType.LongFile, gonePath);
    rmSync(gonePath);
    assert.equal(popNextWork(queuedRepo.repo, "walk1", "chat", WorkType.LongFile), undefined);
    assert.deepEqual(readAllQueuedLines(queuedRepo), []);
    assert.match(readFileSync(getWalkerLogPath(queuedRepo.repo), "utf8"), /gone\.ts/);
});

test("test_helperPool_work_drops_a_queued_file_that_is_gone", () => {
    const queuedRepo = createQueuedRepo();
    const gonePath = addRepoFile(queuedRepo, "gone.ts", "");
    addDebtLine(queuedRepo, WorkType.LongFile, gonePath);
    rmSync(gonePath);
    const run = executeDebtCommand("pool/helperPool.ts", ["work", queuedRepo.repo, "session", WorkType.LongFile]);
    assert.equal(run.stdout.trim(), "none", run.stderr);
    assert.deepEqual(readAllQueuedLines(queuedRepo), []);
});

test("test_storeNamePicks_ignores_a_queued_file_that_is_gone", () => {
    const queuedRepo = createQueuedRepo();
    addDebtLine(queuedRepo, WorkType.FunctionName, queuedRepo.aPath);
    popNextWork(queuedRepo.repo, "walk1", "chat", WorkType.FunctionName);
    const gonePath = addRepoFile(queuedRepo, "gone.ts", "");
    addDebtLine(queuedRepo, WorkType.FunctionName, gonePath);
    rmSync(gonePath);
    assert.equal(storeNamePicks(queuedRepo.repo, "walk1", {} as NamePicks), true);
});

test("test_printWorkInstructions_does_not_throw_for_a_job_whose_file_is_gone", () => {
    const queuedRepo = createQueuedRepo();
    addDebtLine(queuedRepo, WorkType.FunctionName, queuedRepo.aPath);
    popNextWork(queuedRepo.repo, "walk1", "chat", WorkType.FunctionName);
    rmSync(queuedRepo.aPath);
    const run = executeDebtCommand("pool/printWorkInstructions.ts", [queuedRepo.repo, "walk1"]);
    assert.equal(run.status, 0, run.stderr);
});

test("test_listNameFacts_gives_no_facts_for_a_file_that_is_gone", () => {
    const folder = createFolder();
    assert.deepEqual(listNameFacts(folder, join(folder, "removed.ts")), []);
});

test("test_checkJob_passes_a_function_name_job_whose_file_is_gone", () => {
    const repo = createJobRepo({});
    writeFileSync(join(repo, "a.ts"), "");
    storeJobs(repo, createJob(repo, "a.ts", WorkType.FunctionName));
    rmSync(join(repo, "a.ts"));
    const run = executeJobCheck(repo);
    assert.equal(run.status, 0, run.stderr);
});

test("test_buildImporterMap_skips_a_typescript_file_that_is_gone", () => {
    const folder = createFolder();
    writeFileSync(join(folder, "b.ts"), "export const b = 1;\n");
    writeFileSync(join(folder, "a.ts"), "import { b } from './b.ts';\n");
    const map = buildImporterMap([...listGonePaths(folder, ".ts"), join(folder, "a.ts")]);
    assert.deepEqual([...map.get(join(folder, "b.ts"))!], [join(folder, "a.ts")]);
});

test("test_buildImporterMap_skips_a_python_file_that_is_gone", () => {
    const folder = createFolder();
    writeFileSync(join(folder, "b.py"), "def get_b():\n    return 1\n");
    writeFileSync(join(folder, "a.py"), "from b import get_b\n");
    const map = buildImporterMap([...listGonePaths(folder, ".py"), join(folder, "a.py")]);
    assert.deepEqual([...map.get(join(folder, "b.py"))!], [join(folder, "a.py")]);
});

test("test_buildImporterMap_throws_for_a_file_it_cannot_read", () => {
    const folder = createFolder();
    const path = join(folder, "a.ts");
    writeFileSync(path, "");
    chmodSync(path, 0o000);
    assert.throws(buildImporterMap.bind(null, [path]), /EACCES/);
});

test("test_python_listImporters_skips_a_file_that_is_gone", () => {
    const folder = createFolder();
    writeFileSync(join(folder, "a.py"), "import b\n");
    const run = listPythonImporters([...listGonePaths(folder, ".py"), join(folder, "a.py")], join(folder, "b.py"));
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(JSON.parse(run.stdout), [join(folder, "a.py")]);
});

test("test_python_listImporters_throws_for_a_file_it_cannot_read", () => {
    const folder = createFolder();
    const path = join(folder, "a.py");
    writeFileSync(path, "");
    chmodSync(path, 0o000);
    assert.match(listPythonImporters([path], join(folder, "b.py")).stderr, /PermissionError/);
});

test("test_selectNextWork_skips_a_queued_file_whose_folder_is_gone", () => {
    const queuedRepo = createQueuedRepo();
    const gonePath = addRepoFile(queuedRepo, "removedFolder/gone.ts", "");
    addDebtLine(queuedRepo, WorkType.LongFile, gonePath);
    addDebtLine(queuedRepo, WorkType.LongFile, queuedRepo.aPath);
    rmSync(join(queuedRepo.repo, "removedFolder"), { recursive: true });
    assert.equal(selectNextWork(queuedRepo.repo, WorkType.LongFile)!.filePath, queuedRepo.aPath);
});

test("test_checkJob_passes_a_split_job_whose_folder_its_helper_removed", () => {
    const repo = createJobRepo({});
    mkdirSync(join(repo, "part"));
    writeFileSync(join(repo, "part", "a.py"), "def get_one():\n    return 1\n");
    storeJobs(repo, createJob(repo, "part/a.py", WorkType.LongFile));
    rmSync(join(repo, "part"), { recursive: true });
    const run = executeJobCheck(repo);
    assert.equal(run.status, 0, run.stderr);
});
