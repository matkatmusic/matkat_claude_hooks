import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatCheckSection } from "./formatCheckSection.ts";
import { createFixFacts } from "./formatPythonFixSectionsTestHelpers.ts";

test("test_the_check_section_holds_the_check_command_of_the_file", () => {
    const facts = createFixFacts({ checkCommand: "check-command-id" });
    const sectionLines = formatCheckSection(facts);
    const sectionText = sectionLines.join("\n");
    assert.ok(sectionText.includes("check-command-id --all"));
});
