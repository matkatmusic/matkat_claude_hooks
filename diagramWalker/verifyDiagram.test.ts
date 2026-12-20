import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildDiagramText } from "./walkDiagramTestHelpers.ts";
import { assertHasLine, createFakeChecker, createPassingBlocks, createPassingEdges, createVerifyFolder, findTestBlock, writeDiagramFile, writePassingDiagram } from "./verifyTestHelpers.ts";
import { executeDiagramVerification } from "./verifyDiagram.ts";

test("test_verify_diagram_prints_only_ok_and_exits_0_for_a_diagram_with_no_problem", () => {
    const filePath = writePassingDiagram();
    const checkerPath = createFakeChecker('console.log("OK " + process.argv[2]);');
    assert.deepEqual(executeDiagramVerification(filePath, checkerPath), { lines: [`OK ${filePath}`], exitCode: 0 });
});

test("test_verify_diagram_prints_each_warning_with_the_word_warning_before_ok", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: items was seen before";
    findTestBlock(blocks, "B_CHECK").note = "run: bun verify.ts {fixedList}<br/>limit: 5<br/>forgets: items";
    const filePath = writeDiagramFile(createVerifyFolder(), "test.mmd", buildDiagramText(blocks, createPassingEdges()));
    const result = executeDiagramVerification(filePath, createFakeChecker('console.log("OK");'));
    // assert.match(result.lines[0], /^Warning: .*has no visits to <decision> reach <visit limit> check/);
    assert.match(result.lines[0], /^Warning: B_CHECK: this block forgets items/);
    assert.equal(result.lines[result.lines.length - 1], `OK ${filePath}`);
    assert.equal(result.exitCode, 0);
});

test("test_verify_diagram_prints_a_grammar_problem_with_the_block_name_first_and_exits_1", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>saves: items";
    const filePath = writeDiagramFile(createVerifyFolder(), "test.mmd", buildDiagramText(blocks, createPassingEdges()));
    const result = executeDiagramVerification(filePath, createFakeChecker('console.log("OK");'));
    assert.deepEqual(result, { lines: ["B_LIST: the run: line needs a limit: line"], exitCode: 1 });
});

test("test_verify_diagram_prints_the_problem_lines_of_the_checker_and_exits_1", () => {
    const filePath = writePassingDiagram();
    const checkerPath = createFakeChecker('console.log("Mermaid: parse error on line 4"); process.exit(1);');
    const result = executeDiagramVerification(filePath, checkerPath);
    assertHasLine(result.lines, "Mermaid: parse error on line 4");
    assert.equal(result.exitCode, 1);
});

test("test_verify_diagram_runs_the_checker_with_the_path_of_the_diagram_file", () => {
    const filePath = writePassingDiagram();
    const checkerPath = createFakeChecker('console.log("problem in " + process.argv[2]); process.exit(1);');
    assertHasLine(executeDiagramVerification(filePath, checkerPath).lines, `problem in ${filePath}`);
});

test("test_verify_diagram_throws_when_the_checker_crashes_with_no_output", () => {
    const filePath = writePassingDiagram();
    const checkerPath = createFakeChecker("process.exit(1);");
    function executeWithCrashingChecker(): void {
        executeDiagramVerification(filePath, checkerPath);
    }
    assert.throws(executeWithCrashingChecker, /failed/);
});
