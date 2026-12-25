import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { executeNamePicks, readCommandOutput, readRepoFileText, type NamePicksOutput } from "./applyCommandsTestHelpers.ts";
import { executeDebtCommand } from "./debtCommandsTestHelpers.ts";
import { buildTwinPicks, createCommittedTwinRepo, findTwinDebtLog } from "./listRenameItemsTestHelpers.ts";

test("test_a_listed_same_name_line_gives_a_pick_that_the_program_applies", { timeout: 300000 }, () => {
    // Two committed Python files each define getValue, and each has one caller.
    const repo = createCommittedTwinRepo();
    const listRun = executeDebtCommand("listRenameItems.ts", [repo, findTwinDebtLog(repo)]);
    const picks = buildTwinPicks(listRun.stdout);
    assert.equal(picks.length, 2);
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, picks, []));
    assert.deepEqual(output.refusedFunctionPicks, []);
    // The second log holds no same-name message, and each caller follows its own twin.
    assert.doesNotMatch(readFileSync(findTwinDebtLog(repo), "utf8"), /Two functions have the name/);
    assert.match(readRepoFileText(repo, "callerA.py"), /from twinA import getFirstValue[\s\S]*return getFirstValue\(\)/);
    assert.match(readRepoFileText(repo, "callerB.py"), /from twinB import getSecondValue[\s\S]*return getSecondValue\(\)/);
});
