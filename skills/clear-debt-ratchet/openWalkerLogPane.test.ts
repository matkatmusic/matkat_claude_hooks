import { test, type TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createPoolBed } from "../../diagramWalker/pool/helperPoolTestHelpers.ts";
import { createRunSession, executeScript, executeTmux } from "./openWalkerLogPaneTestHelpers.ts";

test("test_the_log_pane_shows_new_lines_only_and_is_not_a_helper_pane", { timeout: 60000 }, (t: TestContext) => {
    // Step 1: a run session with one helper pane, and a log with a line of an older run.
    const bed = createPoolBed(t);
    const logPath = join(bed.queuedRepo.repo, ".claude_hooks", "debtRatchet", "walker.log");
    mkdirSync(dirname(logPath), { recursive: true });
    writeFileSync(logPath, "line of the older run\n");
    createRunSession(bed);
    // Step 2: the log pane opens, then the walker writes a line.
    executeScript(bed, "openWalkerLogPane.ts", ["pool", bed.queuedRepo.repo]);
    appendFileSync(logPath, "line of the new run\n");
    spawnSync("sleep", ["2"]);
    const screen = executeTmux(bed, ["capture-pane", "-p", "-t", "=pool:walker-log"]);
    assert.ok(screen.includes("line of the new run"), screen);
    assert.ok(!screen.includes("older run"), screen);
    // Step 3: closing the helper panes leaves the log pane.
    executeScript(bed, "../../diagramWalker/pool/closeHelperPanes.ts", ["pool"]);
    assert.equal(executeTmux(bed, ["list-windows", "-t", "=pool", "-F", "#{window_name}"]), "walker-log");
});

test("test_openWalkerLogPane_marks_the_session", { timeout: 60000 }, (t: TestContext) => {
    const bed = createPoolBed(t);
    createRunSession(bed);
    executeScript(bed, "openWalkerLogPane.ts", ["pool", bed.queuedRepo.repo]);
    assert.equal(executeTmux(bed, ["show-options", "-v", "-t", "=pool:", "@debt_run"]).trim(), "1");
});
