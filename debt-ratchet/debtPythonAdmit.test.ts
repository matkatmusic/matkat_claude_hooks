// The switch that admits .py files: the scan lists them, and the turn-end check blocks on their debt.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { readDebtPaths } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { listFilesToScan } from "./debtRatchetReportScan.ts";
import { executeHook, executeReport, setUpRepo, writeTranscript } from "./debtRatchetTestHelpers.ts";

test("test_scan_lists_python_files", () => {
    // a temp git repo has a.py
    const repo = realpathSync(setUpRepo(""));
    writeFileSync(`${repo}/a.py`, "def getValue():\n    return 1\n");
    assert.ok(listFilesToScan(repo).includes(`${repo}/a.py`));
});

test("test_turn_end_check_blocks_on_python_debt", () => {
    // a.py has 10 badly named functions
    const repo = realpathSync(setUpRepo(""));
    let source = "";
    for (let index = 0; index < 10; index++)
        source += `def total${index}():\n    return ${index}\n\n\n`;
    writeFileSync(`${repo}/a.py`, source);
    const transcript_path = writeTranscript(mkdtempSync(`${tmpdir()}/debt-python-turn-`), `${repo}/a.py`);
    const output = executeHook({ hook_event_name: "Stop", transcript_path, session_id: randomUUID(), stop_hook_active: false });
    // the output has decision block and names a.py
    assert.match(output, /"decision":"block"/);
    assert.match(output, /a\.py/);
});

test("test_turn_end_check_lets_a_python_test_file_edit_pass", () => {
    // the edit list holds only a clean test_a.py
    const repo = realpathSync(setUpRepo(""));
    writeFileSync(`${repo}/test_a.py`, "def test_a():\n    assert True\n");
    const transcript_path = writeTranscript(mkdtempSync(`${tmpdir()}/debt-python-turn-`), `${repo}/test_a.py`);
    const output = executeHook({ hook_event_name: "Stop", transcript_path, session_id: randomUUID(), stop_hook_active: false });
    assert.doesNotMatch(output, /"decision":"block"/);
});

test("test_scan_log_lists_a_long_python_comment", () => {
    // a.py has one # prose comment over the word limit
    const repo = realpathSync(setUpRepo(""));
    const comment = "# this comment has many more words than the limit allows so the scan has to list this one line as a long comment in its log file\n";
    writeFileSync(`${repo}/a.py`, `${comment}def getValue():\n    return 1\n`);
    executeReport(repo);
    const log = JSON.parse(readFileSync(readDebtPaths(repo).logPath, "utf8"));
    // the log holds the line number in longCommentLines of a.py
    assert.deepEqual(log.details[`${repo}/a.py`]?.longCommentLines, [1]);
});
