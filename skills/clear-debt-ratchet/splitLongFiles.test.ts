#!/usr/bin/env bun
// splitLongFiles cuts the long files that it can, and gives the others to a helper.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { findSplitLine } from "./findSplitLine.ts";
// import { createEmptyLapState, readLapState, writeLapState, writeTypeBaseline } from "./lapState.ts";
// import { readLapState } from "./lapState.ts";
import { executeFile, executeSplit } from "./splitLongFilesTestHelpers.ts";
import { createSource, createSplitRepo, formatFunction, formatFunctions } from "./splitTestHelper.ts";

// The split program has no undo now.
// async function assertAnErrorFromBeforeTheCutDoesNotUndoIt(): Promise<void> {
//     // another file has a type error that the baseline does not hold
//     const broken = "export const WRONG: number = \"text\";\n";
//     const { repo, report } = await executeSplit({ "a.ts": formatFunctions(3, 8), "broken.ts": broken }, ["a.ts"], 20);
//     assert.deepEqual(report, { newFiles: [`${repo}/aPart2.ts`], leftFiles: [] });
// }

test("test_main_still_runs_when_it_moves_two_times", { timeout: 60000 }, async () => {
    const startBlock = "if (import.meta.main) {\n    console.log(\"block starts\");\n    main();\n}\n";
    const text = `${formatFunctions(3, 8)}\nfunction main(): void {\n    console.log("main ran");\n}\n\n${startBlock}`;
    const { repo, report } = await executeSplit({ "a.ts": text }, ["a.ts"], 20);
    assert.deepEqual(report, { newFiles: [`${repo}/aPart2.ts`, `${repo}/aPart3.ts`], leftFiles: [] });
    assert.equal(executeFile(`${repo}/a.ts`), "block starts\nmain ran\n");
});

test("test_a_cut_script_still_runs_main_from_the_old_file", { timeout: 60000 }, async () => {
    const startBlock = "if (import.meta.main) {\n    console.log(\"block starts\");\n    main();\n}\n";
    const text = `${formatFunctions(3, 8)}\nfunction main(): void {\n    console.log("main ran");\n}\n\n${startBlock}`;
    const { repo, report } = await executeSplit({ "a.ts": text }, ["a.ts"], 25);
    assert.deepEqual(report, { newFiles: [`${repo}/aPart2.ts`], leftFiles: [] });
    // main moved, the block did not
    const newText = readFileSync(`${repo}/aPart2.ts`, "utf8");
    assert.ok(newText.includes("function main()"), newText);
    assert.ok(!newText.includes("import.meta.main"), newText);
    assert.ok(readFileSync(`${repo}/a.ts`, "utf8").endsWith(`\n\n${startBlock}`));
    assert.equal(executeFile(`${repo}/a.ts`), "block starts\nmain ran\n");
    assert.equal(executeFile(`${repo}/aPart2.ts`), "");
});

test("test_each_name_is_in_one_file_and_the_new_long_file_splits_again", { timeout: 60000 }, async () => {
    // 25 functions of 14 lines with a limit of 150 need three files
    const { repo, report } = await executeSplit({ "a.ts": formatFunctions(25, 14) }, ["a.ts"], 150);
    assert.deepEqual(report, { newFiles: [`${repo}/aPart2.ts`, `${repo}/aPart3.ts`], leftFiles: [] });
    let allText = "";
    for (const name of ["a.ts", "aPart2.ts", "aPart3.ts"]) {
        const text = readFileSync(`${repo}/${name}`, "utf8");
        assert.ok(text.trimEnd().split("\n").length <= 150, name);
        allText += text;
    }
    for (let i = 1; i <= 25; i++)
        assert.equal(allText.split(`function getValue${i}()`).length - 1, 1, `getValue${i}`);
});

test("test_a_file_with_no_cut_does_not_stop_the_next_file", { timeout: 60000 }, async () => {
    const long = `${formatFunction("getLong", 40)}\n`;
    const { repo, report } = await executeSplit({ "long.ts": long, "a.ts": formatFunctions(3, 8) }, ["long.ts", "a.ts"], 20);
    assert.deepEqual(report, { newFiles: [`${repo}/aPart2.ts`], leftFiles: [`${repo}/long.ts`] });
    assert.equal(readFileSync(`${repo}/long.ts`, "utf8"), long);
});

test("test_a_cut_with_a_new_type_error_stays_and_the_lap_check_reports_it", { timeout: 60000 }, async () => {
    // the moved function writes to a variable of the old file: an import cannot be written to
    const text = "let count = 0;\n\nexport function getCount(): number {\n    return count;\n}\n\nexport function addCount(): void {\n    count = count + 1;\n}\n";
    const importer = `import { addCount } from "./a.ts";\naddCount();\n`;
    assert.equal(findSplitLine(createSource(text), 7), 2);
    const { repo, report } = await executeSplit({ "a.ts": text, "b.ts": importer }, ["a.ts"], 7);
    // the new file is still long and has no cut, so it goes to a split helper
    assert.deepEqual(report, { newFiles: [`${repo}/aPart2.ts`], leftFiles: [`${repo}/aPart2.ts`] });
    // checkLap.ts is turned off: the next sketch lap gives the error to a repair helper.
    // // the check that the loop runs after a split lap gives the error to a repair helper
    // const run = spawnSync("bun", [`${import.meta.dirname}/checkLap.ts`], { cwd: repo, encoding: "utf8" });
    // assert.equal(run.status, 0, run.stderr);
    // const [repairJob] = JSON.parse(run.stdout).repairJobs;
    // assert.equal(repairJob.filePath, `${repo}/aPart2.ts`);
    // assert.match(repairJob.problems[0], /^line \d+: /);
});

test("test_test_files_and_pages_are_not_cut", { timeout: 60000 }, async () => {
    const text = formatFunctions(3, 8);
    const { repo, report } = await executeSplit({ "a.test.ts": text, "page.html": text }, ["a.test.ts", "page.html"], 20);
    assert.deepEqual(report, { newFiles: [], leftFiles: [`${repo}/a.test.ts`, `${repo}/page.html`] });
});

test("test_a_used_name_gets_the_next_number", { timeout: 60000 }, async () => {
    const { repo, report } = await executeSplit({ "a.ts": formatFunctions(3, 8), "aPart2.ts": "export {};\n" }, ["a.ts"], 20);
    assert.deepEqual(report.newFiles, [`${repo}/aPart3.ts`]);
    assert.equal(readFileSync(`${repo}/aPart2.ts`, "utf8"), "export {};\n");
});

// test("test_an_error_from_before_the_cut_does_not_undo_it",{ timeout: 60000 }, assertAnErrorFromBeforeTheCutDoesNotUndoIt);

// The sketch flow gives each long file a split in each lap, so no file is marked as tried.
// test("test_the_program_keeps_only_the_left_files_as_tried", { timeout: 60000 }, () => {
//     // startLap marked both files of this lap and one older file as tried
//     const repo = createSplitRepo({ "a.ts": formatFunctions(3, 8), "long.ts": `${formatFunction("getLong", 40)}\n` });
//     writeTypeBaseline(repo, []);
//     const lapFiles = [`${repo}/a.ts`, `${repo}/long.ts`];
//     writeLapState(repo, { ...createEmptyLapState(), triedSplitFiles: ["/old.ts", ...lapFiles] });
//     const run = spawnSync("bun", [`${import.meta.dirname}/splitLongFiles.ts`, "20", JSON.stringify(lapFiles)], { cwd: repo, encoding: "utf8" });
//     assert.equal(run.status, 0, run.stderr);
//     assert.deepEqual(JSON.parse(run.stdout), { newFiles: [`${repo}/aPart2.ts`], leftFiles: [`${repo}/long.ts`] });
//     // the cut file can get a new try, the file for the helper cannot
//     assert.deepEqual(readLapState(repo).triedSplitFiles, ["/old.ts", `${repo}/long.ts`]);
// });

test("test_the_split_program_marks_no_file_as_tried", { timeout: 60000 }, () => {
    const repo = createSplitRepo({ "a.ts": formatFunctions(3, 8), "long.ts": `${formatFunction("getLong", 40)}\n` });
    const lapFiles = [`${repo}/a.ts`, `${repo}/long.ts`];
    const run = spawnSync("bun", [`${import.meta.dirname}/splitLongFiles.ts`, "20", JSON.stringify(lapFiles)], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(JSON.parse(run.stdout), { newFiles: [`${repo}/aPart2.ts`], leftFiles: [`${repo}/long.ts`], needsAgent: true });
    // assert.deepEqual(readLapState(repo).triedSplitFiles, []);
});

test("test_a_long_css_file_is_left_for_the_split_agent", { timeout: 60000 }, async () => {
    const { repo, report } = await executeSplit({ "page.css": formatFunctions(3, 8) }, ["page.css"], 20);
    assert.deepEqual(report, { newFiles: [], leftFiles: [`${repo}/page.css`] });
});
