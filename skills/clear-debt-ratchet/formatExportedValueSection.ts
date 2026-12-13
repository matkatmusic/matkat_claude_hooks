// The fix prompt lines about exports: which to leave alone, which to fix, and which other files to edit.
import type { FixFacts } from "./buildFixPrompt.ts";
// import { formatRuleSection } from "./formatExportedValuePrompt.ts";
import { formatRuleSectionOfFile } from "./formatExportedValuePrompt.ts";
import { formatSameNameLines } from "./formatSameNameLine.ts";
import { formatTestHelperLines } from "./formatTestHelperLine.ts";

function formatKeptValueLines(facts: FixFacts): string[] {
    const hasValues = facts.exportedValueNames.length > 0;
    if (!hasValues)
        return [];
    return ["", "## Exported values", `Do not change, move or rename these exported values. They have no debt: ${facts.exportedValueNames.join(", ")}`];
}

function formatFlaggedValueLines(facts: FixFacts): string[] {
    const hasValues = facts.flaggedExportedValueNames.length > 0;
    if (!hasValues)
        return [];
    const task = `Change each of these exported values into a getter function, and update every file that uses it: ${facts.flaggedExportedValueNames.join(", ")}`;
    // return ["", "## Flagged exported values", task, ...formatRuleSection(facts.verbs)];
    return ["", "## Flagged exported values", task, ...formatRuleSectionOfFile(facts.sourcePath, facts.verbs)];
}

export function formatExportedValueSection(facts: FixFacts): string[] {
    return [...formatKeptValueLines(facts), ...formatFlaggedValueLines(facts)];
}

export function formatOutsideFileLines(facts: FixFacts): string[] {
    const flaggedExportCount = facts.exportedFunctionsToName.length + facts.flaggedExportedValueNames.length;
    const hasFlaggedExport = flaggedExportCount > 0;
    const helperLines = [...formatTestHelperLines(facts), ...formatSameNameLines(facts)];
    if (!hasFlaggedExport)
        return helperLines;
    return [
        ...helperLines,
        "- each other file that uses a flagged export of this file: find them with rg in the repo",
        "In those other files, change only a use that comes from this file. Another helper can edit the same file: read it again just before each edit, and change only the lines that hold the old name.",
    ];
}
