import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { buildPythonSourceWithLongComments, buildPythonTestForFunction, countLongCommentItems, executeFreshStuckWalkStart, writeRepoFile } from "./debtRatchetRunFreshStuckTestHelpers.ts";
import { executeDebtWalkNext } from "./debtWalkTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

test("test_the_fresh_stuck_run_diagram_passes_the_check_program", () => {
    // assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "debtRatchetRunFreshStuck.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    // assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFreshStuck.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFreshStuck.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_the_fresh_stuck_fix_debt_diagram_passes_the_check_program", () => {
    // assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "debtRatchetRunFixDebtFreshStuck.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    // assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFixDebtFreshStuck.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFixDebtFreshStuck.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_new_items_with_the_text_of_a_stuck_item_are_listed_in_the_next_stop", { timeout: 600000 }, () => {
    // a file with one long comment: the first stop lists one item
    const repo = createRepoWithFiles({ "getValue.py": buildPythonSourceWithLongComments("getValue", 1), "test_getValue.py": buildPythonTestForFunction("getValue", "getValue") });
    const firstStop = executeFreshStuckWalkStart("freshHiddenWalk", repo);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(countLongCommentItems(firstStop.stdout), 1);
    // the agent fixes nothing and adds two more long comments with the same text
    writeRepoFile(repo, "getValue.py", buildPythonSourceWithLongComments("getValue", 3));
    const secondStop = executeDebtWalkNext("freshHiddenWalk", "B_FIX_DEBT", firstStop.walkFolder);
    // the old item is stuck, the two new items are not: the next stop lists these two
    assert.match(secondStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(countLongCommentItems(secondStop.stdout), 2);
});

test("test_stuck_debt_that_a_later_fix_removed_does_not_stop_the_run", { timeout: 600000 }, () => {
    // one long comment in getValue.py: the first stop lists it
    const repo = createRepoWithFiles({ "getValue.py": buildPythonSourceWithLongComments("getValue", 1), "test_getValue.py": buildPythonTestForFunction("getValue", "getValue") });
    const firstStop = executeFreshStuckWalkStart("freshStaleWalk", repo);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    // the agent leaves it: the run retries the stuck debt, so the second round lists it again
    const retryStop = executeDebtWalkNext("freshStaleWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(retryStop.stdout, /block: B_FIX_DEBT/);
    // in the second round the agent leaves it again and adds a second file with a long comment: the first item is stuck and the next stop lists the new item
    writeRepoFile(repo, "getOther.py", buildPythonSourceWithLongComments("getOther", 1));
    writeRepoFile(repo, "test_getOther.py", buildPythonTestForFunction("getOther", "getOther"));
    const secondStop = executeDebtWalkNext("freshStaleWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(secondStop.stdout, /block: B_FIX_DEBT/);
    // the agent fixes both files: the stuck item is gone, so no stuck debt is left
    writeRepoFile(repo, "getValue.py", buildPythonSourceWithLongComments("getValue", 0));
    writeRepoFile(repo, "getOther.py", buildPythonSourceWithLongComments("getOther", 0));
    const lastStop = executeDebtWalkNext("freshStaleWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(lastStop.stdout, /end: complete/);
    assert.match(lastStop.stdout, /block: B_EXIT_COMPLETE/);
});
