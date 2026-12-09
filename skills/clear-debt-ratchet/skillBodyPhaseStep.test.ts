/* Out of use: the loop is now clearDebtLoop.workflow.js.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { formatPhaseStep } from "./skillBodyPhaseStep.ts";

function buildPhaseStep(): string {
    return formatPhaseStep({ maxHelpers: 7, filesPerAgent: 1, projectTop: "/p", workingFolder: "/p", logPath: "/p/log.json", maxFileLines: 100 });
}

function assertPhaseStepHoldsEachInputOfTheLapProgram(inputName: string): void {
    assert.ok(buildPhaseStep().includes(inputName));
}
test("test_phase_step_reads_renames", assertPhaseStepHoldsEachInputOfTheLapProgram.bind(null, "`renames`"));
test("test_phase_step_reads_the_value_script_path", assertPhaseStepHoldsEachInputOfTheLapProgram.bind(null, "valueScriptPath"));
test("test_phase_step_reads_the_fix_script_path", assertPhaseStepHoldsEachInputOfTheLapProgram.bind(null, "fixScriptPath"));
test("test_phase_step_gives_the_old_name_field", assertPhaseStepHoldsEachInputOfTheLapProgram.bind(null, "<functionName>"));
test("test_phase_step_gives_the_max_helper_count", assertPhaseStepHoldsEachInputOfTheLapProgram.bind(null, " 7 "));

function assertPhaseStepNamesTheVerbListFile(): void {
    // a helper can only pick an allowed name when it can read the list
    const verbListPath = resolve(import.meta.dirname, "../../debt-ratchet/eslint.config.js");
    assert.ok(existsSync(verbListPath));
    assert.ok(buildPhaseStep().includes(verbListPath));
}
test("test_phase_step_names_the_verb_list_file", assertPhaseStepNamesTheVerbListFile);

function assertPhaseStepReadsNoProposedRenames(): void {
    // the fix agents propose no names now
    assert.equal(buildPhaseStep().includes("proposedRenames"), false);
}
test("test_phase_step_reads_no_proposed_renames", assertPhaseStepReadsNoProposedRenames);
*/
