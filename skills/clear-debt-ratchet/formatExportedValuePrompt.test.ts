import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatExportedValuePrompt } from "./formatExportedValuePrompt.ts";
import type { ExportedValueJob } from "./exportedValueJobs.ts";

function createJob(): ExportedValueJob {
    return { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts", "/p/b.ts"] };
}

function assertPromptHoldsEachFileOfTheJob(): void {
    // Action: write the prompt of a job with a source file and one importer.
    const lines = formatExportedValuePrompt(createJob(), []).split("\n");
    // Verification: each file has its own line.
    assert.ok(lines.includes("- /p/a.ts"));
    assert.ok(lines.includes("- /p/b.ts"));
}

function assertPromptHoldsEachVerbOfTheList(): void {
    // Action: write the prompt with two verbs that no other text holds.
    const prompt = formatExportedValuePrompt(createJob(), ["zorbify", "quuxate"]);
    // Verification: each verb is in the prompt.
    assert.ok(prompt.includes("zorbify"));
    assert.ok(prompt.includes("quuxate"));
}

function assertEmptyVerbListPrintsNoVerbLine(): void {
    // Action: write the prompt without verbs and with one verb.
    const linesWithoutVerbs = formatExportedValuePrompt(createJob(), []).split("\n");
    const linesWithOneVerb = formatExportedValuePrompt(createJob(), ["zorbify"]).split("\n");
    // Verification: only the verb line is missing.
    assert.equal(linesWithOneVerb.length - linesWithoutVerbs.length, 1);
}

test("test_prompt_holds_each_file_of_the_job", assertPromptHoldsEachFileOfTheJob);

test("test_prompt_holds_each_verb_of_the_list", assertPromptHoldsEachVerbOfTheList);

test("test_empty_verb_list_prints_no_verb_line", assertEmptyVerbListPrintsNoVerbLine);
