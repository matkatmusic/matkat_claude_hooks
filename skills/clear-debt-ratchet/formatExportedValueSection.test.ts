import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { formatExportedValueSection } from "./formatExportedValueSection.ts";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPrompt.ts";

function assertNoExportedValueGivesNoLines(): void {
    // Facts of a file that exports no value give an empty section.
    const facts = { exportedValueNames: [] as string[], flaggedExportedValueNames: [] as string[] } as FixFacts;
    assert.deepEqual(formatExportedValueSection(facts), []);
}
test("test_no_exported_value_gives_no_lines", assertNoExportedValueGivesNoLines);

// The facts of a file that exports LIMIT and NAME, with one debt message on each given line.
function collectFactsOfValues(debtLines: number[]): FixFacts {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/value facts-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(`${repo}/a.ts`, "export const LIMIT = 1;\nexport const NAME = 2;\n");
    const eslintMessages = [];
    for (const line of debtLines)
        eslintMessages.push({ line, column: 1, message: "No global variables: move the value into a function." });
    const detail = { eslintLines: debtLines, eslintMessages, longCommentLines: [], lineCount: 2, missingTest: false };
    const exportedValues = [{ name: "LIMIT", firstLine: 1, lastLine: 1 }, { name: "NAME", firstLine: 2, lastLine: 2 }];
    const sourceFacts = { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues };
    return collectFixFacts(`${repo}/a.ts`, repo, detail, sourceFacts, []);
}

function assertOnlyAFlaggedValueIsInTheFlaggedList(): void {
    const facts = collectFactsOfValues([1]);
    // The flagged value is to be fixed, and the other value stays banned.
    assert.deepEqual(facts.flaggedExportedValueNames, ["LIMIT"]);
    assert.deepEqual(facts.exportedValueNames, ["NAME"]);
}
test("test_only_a_flagged_value_is_in_the_flagged_list", assertOnlyAFlaggedValueIsInTheFlaggedList);

function assertTheMessageOfAFlaggedValueReachesTheFixHelper(): void {
    const facts = collectFactsOfValues([1]);
    assert.equal(facts.eslintMessages.length, 1);
    assert.equal(facts.eslintMessages[0].line, 1);
}
test("test_the_message_of_a_flagged_value_reaches_the_fix_helper", assertTheMessageOfAFlaggedValueReachesTheFixHelper);

function assertAFlaggedValueGivesTheVerbsForItsGetter(): void {
    assert.ok(collectFactsOfValues([1]).verbs.includes("get"));
}
test("test_a_flagged_value_gives_the_verbs_for_its_getter", assertAFlaggedValueGivesTheVerbsForItsGetter);

// The lines of the file list of a prompt: all that comes before the first section.
function listAllowedFileLines(facts: FixFacts): string[] {
    return formatFixPrompt(facts).split("\n## ")[0].split("\n- ").slice(1);
}

function assertAFlaggedValueOpensTheFileList(): void {
    const closedList = listAllowedFileLines(collectFactsOfValues([]));
    const openList = listAllowedFileLines(collectFactsOfValues([1]));
    assert.equal(openList.length - closedList.length, 1);
}
test("test_a_flagged_value_opens_the_file_list", assertAFlaggedValueOpensTheFileList);
