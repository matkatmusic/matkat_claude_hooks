import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatExportedValuePrompt } from "./formatExportedValuePrompt.ts";
import { createJob } from "./formatExportedValuePromptTestHelpers.ts";

test("test_prompt_holds_each_file_of_the_job", () => {
    // Action: write the prompt of a job with a source file and one importer.
    const lines = formatExportedValuePrompt(createJob(), []).split("\n");
    // Verification: each file has its own line.
    assert.ok(lines.includes("- /p/a.ts"));
    assert.ok(lines.includes("- /p/b.ts"));
});

test("test_prompt_holds_each_verb_of_the_list", () => {
    // Action: write the prompt with two verbs that no other text holds.
    const prompt = formatExportedValuePrompt(createJob(), ["zorbify", "quuxate"]);
    // Verification: each verb is in the prompt.
    assert.ok(prompt.includes("zorbify"));
    assert.ok(prompt.includes("quuxate"));
});

test("test_empty_verb_list_prints_no_verb_line", () => {
    // Action: write the prompt without verbs and with one verb.
    const linesWithoutVerbs = formatExportedValuePrompt(createJob(), []).split("\n");
    const linesWithOneVerb = formatExportedValuePrompt(createJob(), ["zorbify"]).split("\n");
    // Verification: only the verb line is missing.
    assert.equal(linesWithOneVerb.length - linesWithoutVerbs.length, 1);
});
