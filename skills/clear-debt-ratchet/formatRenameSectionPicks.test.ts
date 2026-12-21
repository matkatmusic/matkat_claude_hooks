import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatRenameSection } from "./formatFixPrompt.ts";
import { createFixFacts } from "./formatPythonFixSectionsTestHelpers.ts";

test("test_the_picks_form_names_each_function_with_the_path_of_the_file_and_its_old_name", () => {
    // Make facts for /repo/a.ts with two functions that need a new name and the picks switch on.
    const facts = createFixFacts({ sourcePath: "/repo/a.ts", verbs: ["get"], exportedFunctionsToName: ["get_a", "get_b"], asksForPicks: true });
    // Format the section of the function names.
    const lines = formatRenameSection(facts);
    // One line holds the path and the old name of each function.
    assert.equal(lines.includes("Pick a new name for this function. Path: /repo/a.ts Old name: get_a"), true);
    assert.equal(lines.includes("Pick a new name for this function. Path: /repo/a.ts Old name: get_b"), true);
});

test("test_the_picks_form_has_no_sentence_that_asks_for_a_rename_in_each_file", () => {
    // Make facts with one function that needs a new name and the picks switch on.
    const facts = createFixFacts({ verbs: ["get"], exportedFunctionsToName: ["get_a"], asksForPicks: true });
    // Format the section of the function names.
    const text = formatRenameSection(facts).join("\n");
    // The sentence that asks for a rename in each file is not in the text.
    assert.equal(text.includes("Rename each one"), false);
});

test("test_the_old_form_keeps_the_sentence_that_asks_for_a_rename_in_each_file", () => {
    // Make facts with one function that needs a new name and no picks switch.
    const facts = createFixFacts({ verbs: ["get"], exportedFunctionsToName: ["get_a"] });
    // Format the section of the function names.
    const text = formatRenameSection(facts).join("\n");
    // The old sentence is in the text.
    assert.equal(text.includes("Rename each one with a verb above, and update every use of the old name: get_a"), true);
});
