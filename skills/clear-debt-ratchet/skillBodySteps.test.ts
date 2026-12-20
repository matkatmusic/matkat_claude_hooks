// Obsolete: the skill body now uses the loop steps of skillBodyLoopSteps.ts.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSplitJobLines } from "./buildSplitJobLines.ts";
import { listWorkflowSteps, type SkillBodySettings } from "./skillBodySteps.ts";

test("test_the_split_step_holds_the_words_of_buildSplitJobLines_for_each_file", () => {
    const settings: SkillBodySettings = { maxHelpers: 2, filesPerAgent: 3, projectTop: "/r", workingFolder: "/r", logPath: "/r/log.json", maxFileLines: 150 };
    const steps = listWorkflowSteps(settings, ["/r/a.ts", "/r/b.py"], []);
    assert.equal(steps[0].includes(buildSplitJobLines("/r/a.ts", "150").join("\n")), true);
    assert.equal(steps[0].includes(buildSplitJobLines("/r/b.py", "150").join("\n")), true);
});
