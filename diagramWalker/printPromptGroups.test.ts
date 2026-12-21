import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createPromptFolder, parsePromptGroupText, writeFakePrompts } from "../skills/clear-debt-ratchet/listPromptGroupsTestHelpers.ts";
import { executeListProgram } from "./listOperationsTestHelpers.ts";

test("test_print_prompt_groups_program_prints_one_group_for_each_of_two_prompt_files", () => {
    const promptPaths = writeFakePrompts(createPromptFolder(), [["/r/a.ts"], ["/r/b.ts"]]);
    const run = executeListProgram("printPromptGroups.ts", [["2"], ["/r"], promptPaths]);
    assert.equal(run.status, 0);
    assert.deepEqual(parsePromptGroupText(run.stdout.trimEnd()), [[promptPaths[0]], [promptPaths[1]]]);
});
