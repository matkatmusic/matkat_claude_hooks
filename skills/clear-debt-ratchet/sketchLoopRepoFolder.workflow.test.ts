// An agent shell can start in another folder: each program command of an agent sets the repo folder with bun --cwd.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { LoopRun } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createSketchLap, executeFixLap } from "./sketchLoop.workflowTestHelpers.ts";

const programNames = ["runProgramOnce", "removeProgramAnswers", "tmuxFolders", "renameExportedFunction"];

function listBareProgramCommands(run: LoopRun): string[] {
    const bareCommands: string[] = [];
    for (const [label, prompt] of Object.entries(run.promptsByLabel)) {
        for (const programName of programNames) {
            const bareCommand = `bun "/skill/${programName}.ts"`;
            if (prompt.includes(bareCommand))
                bareCommands.push(`${label}: ${bareCommand}`);
        }
    }
    return bareCommands;
}

test("test_each_program_command_of_an_agent_sets_the_repo_folder", async () => {
    // a split box with a left file, so a helper agent runs the next scan
    const split = createSketchLap(SketchBlock.B_SPLIT_FILES, { splitFiles: ["/repo/a.ts"], maxFileLines: 150 });
    const splitRun = await executeFixLap(split, { "program:splitLongFiles": [{ leftFiles: ["/repo/a.ts"] }] });
    // a rename box, so the rename agent runs the rename command
    const rename = createSketchLap(SketchBlock.B_RENAME_FUNCTIONS, { renames: [{ path: "/repo/a.ts", functionName: "thing" }] });
    const names = { "names:/repo/a.ts": [{ names: [{ path: "/repo/a.ts", functionName: "thing", newName: "getThing" }] }], "rename-run": [{ failedRenames: [], leftLines: [] }] };
    const renameRun = await executeFixLap(rename, names);
    // no program command of any prompt starts without --cwd
    assert.deepEqual(listBareProgramCommands(splitRun), []);
    assert.deepEqual(listBareProgramCommands(renameRun), []);
    // the commands that the runs hold do set the folder
    assert.match(splitRun.promptsByLabel["program:start"], /bun --cwd='\/repo' "\/skill\/removeProgramAnswers\.ts"/);
    assert.match(splitRun.promptsByLabel["program:end"], /bun --cwd='\/repo' "\/skill\/tmuxFolders\.ts"/);
    assert.match(renameRun.promptsByLabel["rename-run"], /bun --cwd='\/repo' "\/skill\/renameExportedFunction\.ts"/);
    assert.match(splitRun.promptsByLabel["split:/repo/a.ts"], /bun --cwd='\/repo' "\/skill\/runProgramOnce\.ts"/);
    // the --then form has one --cwd: its second program starts inside runProgramOnce.ts
    const thenPrompt = splitRun.promptsByLabel["program:splitLongFiles"];
    assert.ok(thenPrompt.includes("--then"));
    assert.equal(thenPrompt.split("--cwd").length - 1, 1);
    // no cd in front of a command
    for (const prompt of [...Object.values(splitRun.promptsByLabel), ...Object.values(renameRun.promptsByLabel)])
        assert.equal(prompt.includes("cd '/repo'"), false);
});
