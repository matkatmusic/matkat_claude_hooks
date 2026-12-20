import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildListAndAgentDiagramText, createWalkFolder, executeWalker } from "./walkDiagramTestHelpers.ts";

test("test_a_walk_gives_a_program_one_argument_for_an_arg_line_and_none_for_an_arg_off_line", () => {
    const listNote = "run: bun lines.ts<br/>arg: two words<br/>arg-off: skipped<br/>saves: items<br/>limit: 5";
    const { folder, diagramPath, walkName } = createWalkFolder(buildListAndAgentDiagramText("needs: repoFolder", listNote));
    const run = executeWalker(["start", diagramPath, walkName, "repoFolder=/r"], folder);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /\nGot two words\n/);
    assert.equal(run.stdout.includes("skipped"), false);
});

test("test_a_walk_stops_before_it_runs_a_run_line_with_a_pipe", () => {
    const listNote = "run: bun lines.ts | cat<br/>saves: items<br/>limit: 5";
    const { folder, diagramPath, walkName } = createWalkFolder(buildListAndAgentDiagramText("needs: repoFolder", listNote));
    const run = executeWalker(["start", diagramPath, walkName, "repoFolder=/r"], folder);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /the run: line has the character \|/);
});
