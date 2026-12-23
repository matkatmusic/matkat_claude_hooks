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

test("test_the_picks_check_section_gives_no_check_command", () => {
    const facts = createFixFacts({ checkCommand: "check-command-id", asksForPicks: true });
    const sectionText = formatCheckSection(facts).join("\n");
    assert.ok(sectionText.includes("## Debt check"));
    assert.ok(!sectionText.includes("check-command-id"));
});

test("test_the_picks_check_section_of_a_typescript_file_promises_no_test_run", () => {
    const facts = createFixFacts({ sourcePath: "/repo/a.ts", asksForPicks: true });
    assert.equal(formatCheckSection(facts).join("\n").includes("and the tests"), false);
});

test("test_the_picks_check_section_of_a_python_file_promises_a_test_run", () => {
    const facts = createFixFacts({ sourcePath: "/repo/a.py", asksForPicks: true });
    assert.equal(formatCheckSection(facts).join("\n").includes("and the tests"), true);
});
