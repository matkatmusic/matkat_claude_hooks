import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { assertHasLine, createCalleeText, createCalleeTextWithReturns, createCallerText, createVerifyFolder, getCalleeRunNote, getLastCallCheck, writeDiagramFile } from "./verifyTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

test("test_verifier_passes_a_diagram_that_calls_a_diagram_in_a_folder_with_a_space", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeTextWithReturns());
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    // assert.deepEqual(validateDiagramGrammar(callerPath), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(validateDiagramGrammar(callerPath), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_verifier_reports_a_call_file_that_does_not_exist", () => {
    const callerPath = writeDiagramFile(createVerifyFolder(), "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    assertHasLine(validateDiagramGrammar(callerPath).problems, "B_CALL: the call: file callee.mmd does not exist");
});

test("test_verifier_starts_a_problem_of_a_called_file_with_the_path_of_that_file", () => {
    const folder = createVerifyFolder();
    const calleePath = writeDiagramFile(folder, "callee.mmd", createCalleeText("needs: repoFolder", "run: bun make.ts<br/>saves: fixedList", "result: Made<br/>returns: fixedList"));
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    assertHasLine(validateDiagramGrammar(callerPath).problems, `${calleePath}: B_MAKE: the run: line needs a limit: line`);
});

test("test_verifier_reports_a_needs_name_that_the_passes_line_does_not_give", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeTextWithReturns());
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("", getLastCallCheck()));
    assertHasLine(validateDiagramGrammar(callerPath).problems, "B_CALL: the called diagram needs repoFolder, and the passes: line does not give it");
});

test("test_verifier_reports_a_passes_name_that_is_not_in_the_needs_line_of_the_called_diagram", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeTextWithReturns());
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder, extra", getLastCallCheck()));
    assertHasLine(validateDiagramGrammar(callerPath).problems, "B_CALL: the passes: name extra is not in the needs: line of the called diagram");
});

test("test_verifier_reports_a_passes_name_that_has_no_value", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeText("needs: repoFolder, nothing", getCalleeRunNote(), "result: Made<br/>returns: fixedList"));
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder, nothing", getLastCallCheck()));
    assertHasLine(validateDiagramGrammar(callerPath).problems, "B_CALL: the passes: name nothing has no value on every path that leads to this Call block");
});

test("test_verifier_reports_a_block_after_a_call_block_that_is_not_the_last_call_decision", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeTextWithReturns());
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", "repoFolder is empty"));
    assertHasLine(validateDiagramGrammar(callerPath).problems, `B_CALL: the block after a Call block must be a decision with the check ${getLastCallCheck()}`);
});

test("test_verifier_reports_a_returned_name_that_the_called_diagram_does_not_return", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeText("needs: repoFolder", getCalleeRunNote(), "result: Made"));
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    assertHasLine(validateDiagramGrammar(callerPath).problems, "B_EXIT_COMPLETE: {fixedList} has no value on every path that leads to this block");
});

test("test_verifier_reports_a_diagram_that_calls_itself", () => {
    const folder = createVerifyFolder();
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck(), "caller.mmd"));
    assertHasLine(validateDiagramGrammar(callerPath).problems, "B_CALL: the call: file caller.mmd calls this diagram again, directly or through other diagrams");
});

test("test_verifier_reports_two_diagrams_that_call_each_other", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCallerText("passes: repoFolder", getLastCallCheck(), "caller.mmd"));
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    assertHasLine(validateDiagramGrammar(callerPath).problems, "calls this diagram again, directly or through other diagrams");
});

test("test_verifier_gives_the_same_result_when_the_program_starts_in_another_folder", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeTextWithReturns());
    writeDiagramFile(folder, "caller.mmd", createCallerText("", getLastCallCheck()));
    const modulePath = join(import.meta.dirname, "verifyDiagramGrammar.ts");
    const script = `import { validateDiagramGrammar } from "${modulePath}"; console.log(JSON.stringify(validateDiagramGrammar("caller.mmd")));`;
    const run = spawnSync("bun", ["-e", script], { cwd: folder, encoding: "utf8" });
    const fromOtherFolder = JSON.parse(run.stdout);
    assert.deepEqual(fromOtherFolder, validateDiagramGrammar(join(folder, "caller.mmd")));
});
