import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatExportedValueSection } from "./formatExportedValueSection.ts";
import type { FixFacts } from "./buildFixPrompt.ts";

function assertNoExportedValueGivesNoLines(): void {
    // Facts of a file that exports no value give an empty section.
    const facts = { exportedValueNames: [] as string[] } as FixFacts;
    assert.deepEqual(formatExportedValueSection(facts), []);
}
test("test_no_exported_value_gives_no_lines", assertNoExportedValueGivesNoLines);
