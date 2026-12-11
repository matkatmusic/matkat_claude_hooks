import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatExportedValueSection } from "./formatExportedValueSection.ts";
import type { FixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";
import { collectFactsOfValues } from "./formatExportedValueSectionTestHelpers.ts";

test("test_no_exported_value_gives_no_lines", () => {
    // Facts of a file that exports no value give an empty section.
    const facts = { exportedValueNames: [] as string[], flaggedExportedValueNames: [] as string[] } as FixFacts;
    assert.deepEqual(formatExportedValueSection(facts), []);
});

test("test_only_a_flagged_value_is_in_the_flagged_list", () => {
    const facts = collectFactsOfValues([1]);
    // The flagged value is to be fixed, and the other value stays banned.
    assert.deepEqual(facts.flaggedExportedValueNames, ["LIMIT"]);
    assert.deepEqual(facts.exportedValueNames, ["NAME"]);
});

test("test_the_message_of_a_flagged_value_reaches_the_fix_helper", () => {
    const facts = collectFactsOfValues([1]);
    assert.equal(facts.eslintMessages.length, 1);
    assert.equal(facts.eslintMessages[0].line, 1);
});

test("test_a_flagged_value_gives_the_verbs_for_its_getter", () => {
    assert.ok(collectFactsOfValues([1]).verbs.includes("get"));
});

test("test_a_flagged_value_opens_the_file_list", () => {
    // The lines of the file list of a prompt: all that comes before the first section.
    const closedList = formatFixPrompt(collectFactsOfValues([])).split("\n## ")[0].split("\n- ").slice(1);
    const openList = formatFixPrompt(collectFactsOfValues([1])).split("\n## ")[0].split("\n- ").slice(1);
    assert.equal(openList.length - closedList.length, 1);
});
