// The rename box gives each name pick agent N files, not one function.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeRenamePart } from "./clearDebtLoopRename.workflowTestHelpers.ts";
interface RenameEntry {
    path: string;
    functionName: string;
}
function createEntries(path: string, count: number): RenameEntry[] {
    const entries: RenameEntry[] = [];
    for (let index = 0; index < count; index++)
        entries.push({ path, functionName: `fn${index}` });
    return entries;
}
function createNameAnswer(entries: RenameEntry[]): { names: { path: string; functionName: string; newName: string }[] } {
    const names = [];
    for (const entry of entries)
        names.push({ path: entry.path, functionName: entry.functionName, newName: `get_${entry.functionName}` });
    return { names };
}
function createRenameRunAnswer(): { failedRenames: never[]; leftLines: never[] } {
    return { failedRenames: [], leftLines: [] };
}
function executeRenames(renames: RenameEntry[], answers: Record<string, unknown[]>, filesPerAgent: number): ReturnType<typeof executeRenamePart> {
    answers["rename-run"] ??= [createRenameRunAnswer()];
    return executeRenamePart(`executeRenames(${JSON.stringify(renames)})`, answers, filesPerAgent);
}
test("test_29_functions_in_3_files_with_2_files_per_agent_start_2_pick_agents", async () => {
    // file a has 10 functions, file b has 10, file c has 9
    const first = [...createEntries("/repo/a.ts", 10), ...createEntries("/repo/b.ts", 10)];
    const second = createEntries("/repo/c.ts", 9);
    const answers = { "names:/repo/a.ts": [createNameAnswer(first)], "names:/repo/c.ts": [createNameAnswer(second)], "rename-run": [createRenameRunAnswer()] };
    // run the box with 2 files for each agent
    const run = await executeRenames([...first, ...second], answers, 2);
    // 2 pick agents, then the run agent
    assert.deepEqual(run.calls, ["names:/repo/a.ts", "names:/repo/c.ts", "rename-run"]);
});
test("test_5_files_with_2_files_per_agent_start_3_pick_agents", async () => {
    const renames: RenameEntry[] = [];
    for (const name of ["a", "b", "c", "d", "e"])
        renames.push(...createEntries(`/repo/${name}.ts`, 1));
    const answers = { "names:/repo/a.ts": [{ names: [] }], "names:/repo/c.ts": [{ names: [] }], "names:/repo/e.ts": [{ names: [] }], "rename-run": [createRenameRunAnswer()] };
    const run = await executeRenames(renames, answers, 2);
    assert.deepEqual(run.calls, ["names:/repo/a.ts", "names:/repo/c.ts", "names:/repo/e.ts", "rename-run"]);
});
test("test_1_file_with_40_functions_starts_1_pick_agent", async () => {
    const renames = createEntries("/repo/a.ts", 40);
    const run = await executeRenames(renames, { "names:/repo/a.ts": [createNameAnswer(renames)] }, 2);
    assert.deepEqual(run.calls, ["names:/repo/a.ts", "rename-run"]);
});
test("test_an_empty_list_of_renames_starts_no_agent", async () => {
    const run = await executeRenames([], {}, 2);
    assert.deepEqual(run.calls, []);
});
test("test_the_pick_agent_is_asked_about_each_function_of_its_files", async () => {
    const renames = [...createEntries("/repo/a.ts", 2), ...createEntries("/repo/b.ts", 1)];
    const run = await executeRenames(renames, { "names:/repo/a.ts": [{ names: [] }] }, 2);
    const prompt = run.promptsByLabel["names:/repo/a.ts"];
    for (const entry of renames) {
        assert.ok(prompt.includes(entry.path));
        assert.ok(prompt.includes(entry.functionName));
    }
});
test("test_each_picked_name_reaches_the_rename_run_with_its_function", async () => {
    const renames = [...createEntries("/repo/a.ts", 2), ...createEntries("/repo/b.ts", 1)];
    const run = await executeRenames(renames, { "names:/repo/a.ts": [createNameAnswer(renames)] }, 2);
    const prompt = run.promptsByLabel["rename-run"];
    for (const entry of renames)
        assert.ok(prompt.includes(`'${entry.path}' '${entry.functionName}' 'get_${entry.functionName}'`));
});
test("test_two_files_with_the_same_function_name_each_get_their_own_pick", async () => {
    const renames = [{ path: "/repo/a.ts", functionName: "value" }, { path: "/repo/b.ts", functionName: "value" }];
    const answer = { names: [{ path: "/repo/b.ts", functionName: "value", newName: "getBValue" }, { path: "/repo/a.ts", functionName: "value", newName: "getAValue" }] };
    const run = await executeRenames(renames, { "names:/repo/a.ts": [answer] }, 2);
    const prompt = run.promptsByLabel["rename-run"];
    assert.ok(prompt.includes("'/repo/a.ts' 'value' 'getAValue'"));
    assert.ok(prompt.includes("'/repo/b.ts' 'value' 'getBValue'"));
});
test("test_a_ts_file_and_a_py_file_share_one_pick_agent", async () => {
    const renames = [...createEntries("/repo/a.ts", 1), ...createEntries("/repo/b.py", 1)];
    const run = await executeRenames(renames, { "names:/repo/a.ts": [createNameAnswer(renames)] }, 2);
    assert.deepEqual(run.calls, ["names:/repo/a.ts", "rename-run"]);
});
test("test_a_dead_pick_agent_leaves_NEW_NAME_and_the_other_group_keeps_its_names", async () => {
    const first = createEntries("/repo/a.ts", 1);
    const second = createEntries("/repo/b.ts", 1);
    const run = await executeRenames([...first, ...second], { "names:/repo/a.ts": [null], "names:/repo/b.ts": [createNameAnswer(second)] }, 1);
    const prompt = run.promptsByLabel["rename-run"];
    assert.ok(prompt.includes("'/repo/a.ts' 'fn0' NEW_NAME"));
    assert.ok(prompt.includes("'/repo/b.ts' 'fn0' 'get_fn0'"));
    assert.equal(run.result, true);
});
test("test_a_throwing_pick_agent_leaves_NEW_NAME_and_the_run_goes_on", async () => {
    const first = createEntries("/repo/a.ts", 1);
    const second = createEntries("/repo/b.ts", 1);
    const run = await executeRenames([...first, ...second], { "names:/repo/a.ts": [new Error("the agent call threw")], "names:/repo/b.ts": [createNameAnswer(second)] }, 1);
    const prompt = run.promptsByLabel["rename-run"];
    assert.ok(prompt.includes("'/repo/a.ts' 'fn0' NEW_NAME"));
    assert.ok(prompt.includes("'/repo/b.ts' 'fn0' 'get_fn0'"));
});
test("test_a_missing_empty_or_extra_name_gives_NEW_NAME_or_is_ignored", async () => {
    const renames = createEntries("/repo/a.ts", 3);
    // fn0 is named, fn1 has no name, fn2 has an empty name, and ghost was not asked
    const answer = { names: [{ path: "/repo/a.ts", functionName: "fn0", newName: "getZero" }, { path: "/repo/a.ts", functionName: "fn2", newName: "" }, { path: "/repo/a.ts", functionName: "ghost", newName: "getGhost" }] };
    const run = await executeRenames(renames, { "names:/repo/a.ts": [answer] }, 1);
    const prompt = run.promptsByLabel["rename-run"];
    assert.ok(prompt.includes("'/repo/a.ts' 'fn0' 'getZero'"));
    assert.ok(prompt.includes("'/repo/a.ts' 'fn1' NEW_NAME"));
    assert.ok(prompt.includes("'/repo/a.ts' 'fn2' NEW_NAME"));
    assert.ok(!prompt.includes("getGhost"));
    assert.equal(run.result, true);
});
