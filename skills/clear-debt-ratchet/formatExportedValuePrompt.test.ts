import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatExportedValuePrompt } from "./formatExportedValuePrompt.ts";
import { createJob } from "./formatExportedValuePromptTestHelpers.ts";

test("test_the_value_prompt_checks_only_the_global_variable_kind", () => {
    assert.ok(formatExportedValuePrompt(createJob(), []).includes("--kind globalVariable"));
});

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

test("test_a_python_value_job_gets_the_python_rules", () => {
    // job with a .py source
    const prompt = formatExportedValuePrompt({ ...createJob(), sourcePath: "/p/a.py" }, []);
    // the prompt holds getInstance and no 'typeof'
    assert.ok(prompt.includes("getInstance"));
    assert.equal(prompt.includes("typeof"), false);
});

test("test_a_python_value_prompt_names_no_rule_h", () => {
    // job with a .py source
    const prompt = formatExportedValuePrompt({ ...createJob(), sourcePath: "/p/a.py" }, []);
    // the header names rule (f), and the prompt names no rule (h)
    assert.ok(prompt.includes("each other file that rule (f) names:"));
    assert.equal(prompt.includes("(h)"), false);
});

test("test_empty_verb_list_prints_no_verb_line", () => {
    // Action: write the prompt without verbs and with one verb.
    const linesWithoutVerbs = formatExportedValuePrompt(createJob(), []).split("\n");
    const linesWithOneVerb = formatExportedValuePrompt(createJob(), ["zorbify"]).split("\n");
    // Verification: only the verb line is missing.
    assert.equal(linesWithOneVerb.length - linesWithoutVerbs.length, 1);
});
