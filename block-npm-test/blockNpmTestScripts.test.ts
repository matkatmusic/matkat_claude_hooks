// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readdirSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";


import { buildBackgroundTestScript, removeOldLogs } from "./blockNpmTestScripts.ts";

function getMonitorScriptPath(): string {
    return `${import.meta.dirname}/monitorTestRun.ts`;
}

function test_removeOldLogsDeletesOnlyOldFiles() {
    const dir = mkdtempSync(`${tmpdir()}/tasktools-npm-test-`);
    writeFileSync(`${dir}/old.log`, "old");
    writeFileSync(`${dir}/fresh.log`, "fresh");
    const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    utimesSync(`${dir}/old.log`, eightDaysAgo, eightDaysAgo);
    removeOldLogs(dir, Date.now(), 604800000);
    assert.deepEqual(readdirSync(dir), ["fresh.log"]);
}

test("removeOldLogs: deletes files older than 7 days, keeps fresh ones", test_removeOldLogsDeletesOnlyOldFiles);

function test_removeOldLogsSkipsVanishedFile() {
    const dir = mkdtempSync(`${tmpdir()}/tasktools-npm-test-`);
    // a link to nothing is listed but has no file, like a log renamed after the listing
    symlinkSync(`${dir}/renamed.log.done`, `${dir}/renamed.log.summary`);
    removeOldLogs(dir, Date.now(), 604800000);
    assert.deepEqual(readdirSync(dir), ["renamed.log.summary"]);
}

test("removeOldLogs: skips a listed file that is gone", test_removeOldLogsSkipsVanishedFile);

function test_buildBackgroundTestScriptWritesDoneFile() {
    const script = buildBackgroundTestScript("npm test", "/tmp/tasktools-npm-test/123.log", 3600);
    assert.match(script, /\( npm test \) > \/tmp\/tasktools-npm-test\/123\.log\.summary 2>&1/);
    assert.match(script, /echo "exit code: \$\?" >> \/tmp\/tasktools-npm-test\/123\.log\.summary/);
    assert.match(script, /mv \/tmp\/tasktools-npm-test\/123\.log\.summary \/tmp\/tasktools-npm-test\/123\.log\.done/);
    assert.match(script, /sleep 3600/);
    assert.match(script, /kill -KILL 0/);
}

test("buildBackgroundTestScript: writes the summary, then renames it to the done file", test_buildBackgroundTestScriptWritesDoneFile);

function test_buildBackgroundTestScriptKillsLongRun() {
    const dir = mkdtempSync(`${tmpdir()}/tasktools-npm-test-`);
    const logPath = `${dir}/1.log`;
    const script = buildBackgroundTestScript("sleep 30", logPath, 1);
    spawn("bash", ["-c", script], { detached: true, stdio: "ignore" }).unref();
    const monitor = spawnSync("bun", [getMonitorScriptPath(), logPath, "10"], { encoding: "utf8" });
    assert.match(monitor.stdout, /TEST RUN FINISHED/);
    assert.match(monitor.stdout, /killed after 1 seconds/);
}

test("buildBackgroundTestScript: kills the whole run after killAfterSeconds and the monitor reports it", test_buildBackgroundTestScriptKillsLongRun);

function test_buildBackgroundTestScriptLeavesNoTimerSleep() {
    const dir = mkdtempSync(`${tmpdir()}/tasktools-npm-test-`);
    const logPath = `${dir}/1.log`;
    // 3577 is a unique sleep length so pgrep finds only this run's timer.
    const script = buildBackgroundTestScript("sleep 1", logPath, 3577);
    spawn("bash", ["-c", script], { detached: true, stdio: "ignore" }).unref();
    const monitor = spawnSync("bun", [getMonitorScriptPath(), logPath, "10"], { encoding: "utf8" });
    assert.match(monitor.stdout, /exit code: 0/);
    const leftover = spawnSync("pgrep", ["-f", "sleep 3577"], { encoding: "utf8" });
    assert.equal(leftover.stdout, "");
}

test("buildBackgroundTestScript: a finished run leaves no kill-timer sleep behind", test_buildBackgroundTestScriptLeavesNoTimerSleep);

function test_printDoneFileWhenRunFinished() {
    const dir = mkdtempSync(`${tmpdir()}/monitor-test-run-`);
    writeFileSync(`${dir}/1.log.done`, "all passing\nexit code: 0\n");
    const run = spawnSync("bun", [getMonitorScriptPath(), `${dir}/1.log`, "5"], { encoding: "utf8" });
    assert.equal(run.status, 0);
    assert.match(run.stdout, /TEST RUN FINISHED/);
    assert.match(run.stdout, /all passing\nexit code: 0/);
}

test("monitorTestRun.ts: prints the done file when the test run is finished", test_printDoneFileWhenRunFinished);

function test_reportStillInProgressAfterWaitLimit() {
    const dir = mkdtempSync(`${tmpdir()}/monitor-test-run-`);
    const run = spawnSync("bun", [getMonitorScriptPath(), `${dir}/1.log`, "1"], { encoding: "utf8" });
    assert.equal(run.status, 0);
    assert.match(run.stdout, /TEST RUN STILL IN PROGRESS/);
}

test("monitorTestRun.ts: says still in progress when the wait limit passes", test_reportStillInProgressAfterWaitLimit);
