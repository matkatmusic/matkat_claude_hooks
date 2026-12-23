import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { buildPythonSourceText, buildPythonTestFileText, executeArgFormWalkStart } from "./debtWalkTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

test("test_the_arg_form_draft_of_the_run_diagram_passes_the_check_program", () => {
    // assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "debtRatchetRunArgForm.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    // assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunArgForm.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunArgForm.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_the_arg_form_draft_of_the_fix_debt_diagram_passes_the_check_program", () => {
    // assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "debtRatchetRunFixDebtArgForm.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    // assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFixDebtArgForm.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFixDebtArgForm.mmd")), { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_a_clean_python_repo_ends_complete_at_once_in_the_arg_form", { timeout: 300000 }, () => {
    const repo = createRepoWithFiles({ "getValue.py": buildPythonSourceText(2), "test_getValue.py": buildPythonTestFileText("getValue") });
    const run = executeArgFormWalkStart("cleanArgWalk", repo);
    assert.match(run.stdout, /end: complete/);
    assert.match(run.stdout, /block: B_EXIT_COMPLETE/);
});

test("test_a_python_repo_with_only_a_long_file_stops_at_the_fix_block_and_names_the_file_in_the_arg_form", { timeout: 300000 }, () => {
    const repo = createRepoWithFiles({ "getValue.py": buildPythonSourceText(70), "test_getValue.py": buildPythonTestFileText("getValue") });
    const run = executeArgFormWalkStart("longArgWalk", repo);
    assert.match(run.stdout, /block: B_FIX_DEBT/);
    assert.match(run.stdout, new RegExp(`These are the files to split: ${join(repo, "getValue.py")}`));
});
