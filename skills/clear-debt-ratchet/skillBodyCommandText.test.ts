// The command text gives the number of helpers and the number of files per agent.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
// import { buildBodyFromLog, getCopyPath, getWritePath } from "./skillBodyTestHelper.ts";
import { buildBodyFromLog } from "./skillBodyTestHelper.ts";

function assertCommandTextGivesTheFilesPerAgent(commandText: string, filesPerAgent: number): void {
    const { repo } = buildBodyFromLog(commandText, ["a.ts"], []);
    // assert.match(body, new RegExp(`startLap\\.ts" \\d+ ${filesPerAgent}\n`));
    assert.ok(readFileSync(getLoopWorkflowCopyPath(repo), "utf8").includes(`const filesPerAgent = ${filesPerAgent}\n`));
}

function assertCommandTextThrowsForTheFilesPerAgent(commandText: string): void {
    assert.throws(buildBodyFromLog.bind(null, commandText, ["a.ts"], []), /files per agent/);
}

// Obsolete: the split step runs no copy writer. startLap.ts gets the numbers.
// function assertTheSplitStepCommandCarriesTheFilesPerAgent(): void {
//     const { body } = buildBodyFromLog("7 3", [], ["b.ts"]);
//     assert.ok(body.includes(`bun "${getWritePath()}" 7 3`));
// }

function assertCommandTextGivesTheMaxHelpers(commandText: string, maxHelpers: number): void {
    const { repo } = buildBodyFromLog(commandText, ["a.ts"], []);
    // assert.match(body, new RegExp(`startLap\\.ts" ${maxHelpers} \\d+\n`));
    assert.ok(readFileSync(getLoopWorkflowCopyPath(repo), "utf8").includes(`const maxHelpers = ${maxHelpers}\n`));
}

function assertCommandTextThrowsForTheNumberOfHelpers(commandText: string): void {
    assert.throws(buildBodyFromLog.bind(null, commandText, ["a.ts"], []), /number of helpers/);
}

test(`test_command text "" gives 1 files per agent`, assertCommandTextGivesTheFilesPerAgent.bind(null, "", 1));
test(`test_command text "5" gives 1 files per agent`, assertCommandTextGivesTheFilesPerAgent.bind(null, "5", 1));
test(`test_command text "2 3" gives 3 files per agent`, assertCommandTextGivesTheFilesPerAgent.bind(null, "2 3", 3));
test(`test_command text "2 3 extra\\n" gives 3 files per agent`, assertCommandTextGivesTheFilesPerAgent.bind(null, "2 3 extra\n", 3));

test(`test_command text "2 0" throws for the files per agent`, assertCommandTextThrowsForTheFilesPerAgent.bind(null, "2 0"));
test(`test_command text "2 -1" throws for the files per agent`, assertCommandTextThrowsForTheFilesPerAgent.bind(null, "2 -1"));
test(`test_command text "2 2.5" throws for the files per agent`, assertCommandTextThrowsForTheFilesPerAgent.bind(null, "2 2.5"));
test(`test_command text "2 abc" throws for the files per agent`, assertCommandTextThrowsForTheFilesPerAgent.bind(null, "2 abc"));

// test("test_the_split_step_command_carries_the_files_per_agent", assertTheSplitStepCommandCarriesTheFilesPerAgent);

// The second word is now the number of files per agent, so "3 extra words" throws.
test(`test_command text "7" gives 7 helpers`, assertCommandTextGivesTheMaxHelpers.bind(null, "7", 7));
test(`test_command text "" gives 4 helpers`, assertCommandTextGivesTheMaxHelpers.bind(null, "", 4));
test(`test_command text "\\n" gives 4 helpers`, assertCommandTextGivesTheMaxHelpers.bind(null, "\n", 4));
test(`test_command text "3 5 extra words\\n" gives 3 helpers`, assertCommandTextGivesTheMaxHelpers.bind(null, "3 5 extra words\n", 3));

test(`test_command text "0" throws`, assertCommandTextThrowsForTheNumberOfHelpers.bind(null, "0"));
test(`test_command text "-1" throws`, assertCommandTextThrowsForTheNumberOfHelpers.bind(null, "-1"));
test(`test_command text "2.5" throws`, assertCommandTextThrowsForTheNumberOfHelpers.bind(null, "2.5"));
test(`test_command text "abc" throws`, assertCommandTextThrowsForTheNumberOfHelpers.bind(null, "abc"));
