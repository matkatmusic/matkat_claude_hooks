import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCallerForTheCheckProgram, createCallerWithCalleeInHome, executeProgramWithHome } from "./callHomeFolderTestHelpers.ts";
import { assertHasLine } from "./verifyTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

test("test_the_walker_opens_a_call_path_that_starts_with_tilde_slash_in_the_home_folder", { timeout: 120000 }, () => {
    const { homeFolder, callerFolder, callerPath } = createCallerWithCalleeInHome("~/calleeInHome.mmd");
    const run = executeProgramWithHome("walkDiagram.ts", ["start", callerPath, "homeWalk", "repoFolder=/r"], homeFolder, callerFolder);
    assert.match(run.stdout, /block: B_INNER/);
});

test("test_the_check_program_opens_a_call_path_that_starts_with_tilde_slash_in_the_home_folder", { timeout: 120000 }, () => {
    const { homeFolder, callerFolder, callerPath } = createCallerForTheCheckProgram("~/calleeInHome.mmd");
    const run = executeProgramWithHome("printGrammarResultTestHelpers.ts", [callerPath], homeFolder, callerFolder);
    // assert.deepEqual(JSON.parse(run.stdout), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(JSON.parse(run.stdout), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_a_call_path_that_starts_with_tilde_and_a_name_stays_a_name_beside_the_diagram", () => {
    const { callerPath } = createCallerForTheCheckProgram("~other/calleeInHome.mmd");
    assertHasLine(validateDiagramGrammar(callerPath).problems, "B_CALL: the call: file ~other/calleeInHome.mmd does not exist");
});

test("test_a_call_path_with_a_tilde_inside_stays_a_path_beside_the_diagram", () => {
    const { callerPath } = createCallerForTheCheckProgram("sub/~/calleeInHome.mmd");
    assertHasLine(validateDiagramGrammar(callerPath).problems, "B_CALL: the call: file sub/~/calleeInHome.mmd does not exist");
});
