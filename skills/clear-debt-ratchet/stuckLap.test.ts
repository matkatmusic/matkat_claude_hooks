// The lap program with stuck items: it goes on to the next kind and then gives the exit box.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { createRepo } from "./renameDebtTestHelper.ts";
import { readRunState, writeRunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
// import { executeSketchLap, getLongSourceText, listLapBlocks, listLapsUntilStop } from "./startSketchLapTestHelpers.ts";
import { executeSketchLap, getLongSourceText, listLapBlocks, listLapsUntilExit } from "./startSketchLapTestHelpers.ts";
import { getRemainingDebtPath } from "./writeRunReport.ts";

test("test_a_lap_that_removes_nothing_goes_on_to_the_next_kind", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.ts": getLongSourceText() });
    const first = await executeSketchLap(repo, [], 1);
    const second = await executeSketchLap(repo, [], 2);
    assert.equal(first.block, SketchBlock.B_SPLIT_FILES);
    assert.notEqual(second.block, SketchBlock.B_SPLIT_FILES);
    // assert.notEqual(second.block, SketchBlock.B_STOP_NO_DEBT_REMOVED);
    assert.notEqual(second.block, SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    assert.ok(second.stuckItems![0].startsWith(`longFile: ${repo}/a.ts: `));
});

test("test_a_stuck_file_gets_no_agent_while_new_debt_of_its_kind_waits", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.ts": getLongSourceText() });
    await executeSketchLap(repo, [], 1);
    writeFileSync(`${repo}/b.ts`, getLongSourceText());
    const second = await executeSketchLap(repo, [], 2);
    assert.deepEqual(second.splitFiles, [`${repo}/b.ts`]);
});

test("test_a_second_scan_that_sets_items_aside_gives_the_same_answer", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.ts": getLongSourceText() });
    await executeSketchLap(repo, [], 1);
    const first = await executeSketchLap(repo, [], 2);
    const stuckLines = readRunState(repo).stuckLines;
    const second = await executeSketchLap(repo, [], 2);
    assert.deepEqual(second, first);
    assert.deepEqual(readRunState(repo).stuckLines, stuckLines);
});

// test("test_a_run_with_one_open_place_retries_it_one_time_and_names_it_at_the_stop", { timeout: 120000 }, async () => {
//     const laps = await listLapsUntilStop(createRepo({ "a.txt": "x\n" }), ["a.txt:1: x"]);
//     assert.deepEqual(listLapBlocks(laps), [SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_STOP_NO_DEBT_REMOVED]);
//     assert.deepEqual(laps[2].stuckItems, ["other: a.txt:1: x"]);
// });
test("test_a_run_with_one_open_place_gives_one_box_and_names_the_place_at_the_exit", { timeout: 120000 }, async () => {
    const laps = await listLapsUntilExit(createRepo({ "a.txt": "x\n" }), ["a.txt:1: x"]);
    assert.deepEqual(listLapBlocks(laps), [SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
    assert.deepEqual(laps[1].stuckItems, ["other: a.txt:1: x"]);
});

test("test_the_exit_lap_writes_the_remaining_debt", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.txt": "x\n" });
    await listLapsUntilExit(repo, ["a.txt:1: x"]);
    assert.equal(readFileSync(getRemainingDebtPath(repo), "utf8"), "a.txt:1: x\n");
});

test("test_a_stuck_place_stays_listed_while_a_new_place_gets_the_repair", { timeout: 120000 }, async () => {
    const repo = createRepo({ "a.txt": "x\n" });
    await executeSketchLap(repo, ["a.txt:1: x"], 1);
    const second = await executeSketchLap(repo, ["a.txt:1: x", "b.txt:2: y"], 2);
    assert.deepEqual([second.openPlaces, second.stuckPlaces], [["b.txt:2: y"], ["a.txt:1: x"]]);
});

test("test_a_bad_file_name_that_comes_back_does_not_hide_the_other_debt", { timeout: 120000 }, async () => {
    const repo = createRepo({ "bad-name.ts": getLongSourceText() });
    await executeSketchLap(repo, [], 1);
    // the name had its box, another box ran, and now the same name is back
    writeRunState(repo, { ...readRunState(repo), lastBox: undefined, debtKeys: [], shapeKeys: [] });
    const second = await executeSketchLap(repo, [], 2);
    // the rename box still gets the name, and the lap sees the other debt
    assert.deepEqual([second.block, second.fileNameRename], [SketchBlock.B_RENAME_FILES, true]);
    assert.deepEqual([second.debtCounts.fileName, second.debtCounts.longFile], [1, 1]);
});

test("test_a_stuck_bad_file_name_does_not_hide_the_other_debt",{ timeout: 120000 }, async () => {
    const repo = createRepo({ "bad-name.ts": getLongSourceText() });
    const laps = await listLapsUntilExit(repo);
    const blocks = listLapBlocks(laps);
    assert.deepEqual(blocks.slice(0, 2), [SketchBlock.B_RENAME_FILES, SketchBlock.B_SPLIT_FILES]);
    assert.ok(laps.at(-1)!.stuckItems!.join("\n").includes(`fileName: ${repo}/bad-name.ts: `));
    // the retry is after a passing suite, so the file name has one box only
    assert.equal(blocks.includes(SketchBlock.B_RENAME_FILES, 1), false, blocks.join(" "));
});

test("test_a_not_exported_function_name_is_open_after_the_rename_program_renamed_the_exported_one", { timeout: 120000 }, async () => {
    // a file has an exported name and a local name that both need a verb
    const repo = createRepo({ "a.ts": "export function total(): number {\n    return amount();\n}\nfunction amount(): number {\n    return 1;\n}\n" });
    const first = await executeSketchLap(repo, [], 1);
    assert.equal(first.block, SketchBlock.B_RENAME_FUNCTIONS);
    assert.equal(first.renames?.length, 1);
    // the rename program renames the exported function only
    writeFileSync(`${repo}/a.ts`, "export function getTotal(): number {\n    return amount();\n}\nfunction amount(): number {\n    return 1;\n}\n");
    const second = await executeSketchLap(repo, [], 2);
    // the local name is not stuck, and a fix helper gets it
    assert.equal(second.stuckItems, undefined);
    assert.equal(second.block, SketchBlock.B_RENAME_FUNCTIONS);
    assert.ok(second.fixScriptPath);
});
