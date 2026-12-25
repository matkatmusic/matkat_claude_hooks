// Writes the facts of one fix prompt as the prompt text.
import { existsSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { BlockReason, type UntestableFunction } from "./sourceFacts.ts";
import type { FixFacts } from "./buildFixPrompt.ts";
import { formatOutsideFileLines } from "./formatExportedValueSection.ts";
import { getPythonTestRuleLines, listPythonTestHelperLines } from "./formatPythonFixSections.ts";
// import { readWordLimit } from "../../comment-length-limiter/commentText.ts";

// The helper reads the messages from the check command, so the prompt lists none.
// export function formatEslintSection(facts: FixFacts): string[] {
//     const hasMessages = facts.eslintMessages.length > 0;
//     if (!hasMessages)
//         return [];
//     const lines = ["", "## eslint messages", "Fix each one."];
//     lines.push("The line and column numbers are from before your first edit. Find each place by its line text.");
//     for (const entry of facts.eslintMessages)
//         lines.push(`- line ${entry.line}, column ${entry.column}: ${entry.message}`, `    line text: ${entry.text}`);
//     return lines;
// }

// A list of kept names is long, and the check command flags the bad names.
export function getKeptNamesRuleLine(): string {
    return "Rename only a function that the check command flags. Do not rename any other exported name.";
}

// export function formatRenameSection(facts: FixFacts): string[] {
//     const hasVerbs = facts.verbs.length > 0;
//     if (!hasVerbs)
//         return [];
//     const lines = ["", "## Function names", `A function name starts with one of these verbs: ${facts.verbs.join(", ")}`];
//     const hasExportedNames = facts.exportedNames.length > 0;
//     if (hasExportedNames)
//         // lines.push(`These functions are exported. Do not rename them: ${facts.exportedNames.join(", ")}`);
//         lines.push(getKeptNamesRuleLine());
//     const hasNamesToPick = facts.exportedFunctionsToName.length > 0;
//     if (hasNamesToPick && facts.asksForPicks) {
//         for (const functionName of facts.exportedFunctionsToName)
//             lines.push(`Pick a new name for this function. Path: ${facts.sourcePath} Old name: ${functionName}`);
//         return lines;
//     }
//     if (hasNamesToPick)
//         lines.push(`The debt flags these exported functions. Rename each one with a verb above, and update every use of the old name: ${facts.exportedFunctionsToName.join(", ")}`);
//     // lines.push(`Pick a new name for each of these exported functions: ${facts.exportedFunctionsToName.join(", ")}.  Do not change the name in any file. Put one line for each in your report, in this exact form:`, `rename: ${facts.sourcePath} <old name> -> <new name>`);
//     return lines;
// }

function formatNamesToPickLines(facts: FixFacts): string[] {
    const hasNamesToPick = facts.exportedFunctionsToName.length > 0;
    if (!hasNamesToPick)
        return [];
    if (facts.asksForPicks) {
        const lines: string[] = [];
        for (const functionName of facts.exportedFunctionsToName)
            lines.push(`Pick a new name for this function. Path: ${facts.sourcePath} Old name: ${functionName}`);
        return lines;
    }
    return [`The debt flags these exported functions. Rename each one with a verb above, and update every use of the old name: ${facts.exportedFunctionsToName.join(", ")}`];
}

export function formatRenameSection(facts: FixFacts): string[] {
    const hasVerbs = facts.verbs.length > 0;
    if (!hasVerbs)
        return [];
    const lines = ["", "## Function names", `A function name starts with one of these verbs: ${facts.verbs.join(", ")}`];
    const hasExportedNames = facts.exportedNames.length > 0;
    if (hasExportedNames)
        // lines.push(`These functions are exported. Do not rename them: ${facts.exportedNames.join(", ")}`);
        lines.push(getKeptNamesRuleLine());
    lines.push(...formatNamesToPickLines(facts));
    return lines;
}

export function formatLoopSection(facts: FixFacts): string[] {
    if (!facts.hasArrayCallMessage)
        return [];
    const isPython = facts.sourcePath.endsWith(".py");
    if (isPython)
        return ["", "## Loops", "Rewrite each comprehension, generator expression, map(), filter(), reduce() and lambda as a `for` loop that appends to a named list, and pass a named function."];
    return ["", "## Loops", "Rewrite array calls as a `for()` loop with named booleans."];
}

export function formatConditionSection(facts: FixFacts): string[] {
    if (!facts.hasConditionMessage)
        return [];
    return ["", "## Conditions", "The check flags an `if` or `while` condition over 50 characters, or with two or more `and` or `or`. Put that condition in a named variable first."];
}

export function formatInlineFunctionSection(facts: FixFacts): string[] {
    if (!facts.hasInlineFunctionMessage)
        return [];
    const isPython = facts.sourcePath.endsWith(".py");
    if (isPython)
        return ["", "## Inline functions", "The check flags every `lambda`, also one that you assign to a name. Write a `def` with a name, and use that name."];
    return ["", "## Inline functions", "The check flags a function that you write inside the brackets of a call. Declare a named function, and pass its name."];
}

// The check command prints the long comment lines.
// export function formatLongLineSection(facts: FixFacts): string[] {
//     const hasLongLines = facts.longLines.length > 0;
//     if (!hasLongLines)
//         return [];
//     const lines = ["", "## Long comment lines", `Rewrite the comments below to under ${readWordLimit()} words, keeping each on one line.`];
//     for (const entry of facts.longLines)
//         lines.push(`- line ${entry.line}: ${entry.text}`);
//     return lines;
// }

function formatUntestableNames(untestable: UntestableFunction[], reason: BlockReason): string[] {
    const names: string[] = [];
    for (const entry of untestable) {
        const hasReason = entry.reason === reason;
        if (hasReason)
            names.push(`// - ${entry.functionName}`);
    }
    return names;
}

function formatUntestableBlock(untestable: UntestableFunction[]): string[] {
    const hasUntestable = untestable.length > 0;
    if (!hasUntestable)
        return [];
    const lines = ["Put this comment block at the top of the test file:", "```"];
    for (const reason of Object.values(BlockReason)) {
        const names = formatUntestableNames(untestable, reason);
        const hasNames = names.length > 0;
        if (hasNames)
            lines.push(`// No test, because the function ${reason}:`, ...names);
    }
    lines.push("```");
    return lines;
}

function getTestRuleLines(): string[] {
    return [
        "For each function that needs to have a test written for it:",
        "- Read the function body before you think of what to test, so you can test for an expected value.",
        "- Test one behavior only per test function.",
        "- Write many small tests, do not write one large test.",
        "- Write one plain-language comment for each step in the test body.",
        "- Call the real function being tested in the test body.",
        "- Assert on a real value that the function returns or writes.",
        "- Assert on boundary value inputs and edge-case inputs to ensure expected behavior.",
        "- Do not assert on prompt wording or message wording.",
        "Do not change the source file to make it testable.",
    ];
}

function formatTestRules(functionsToTest: string[]): string[] {
    const lines = ["Functions to test:"];
    for (const name of functionsToTest)
        lines.push(`- ${name}`);
    lines.push(...getTestRuleLines());
    return lines;
}

export function formatNewTestSection(facts: FixFacts): string[] {
    if (!facts.isNewTestFile)
        return [];
    const lines = ["", "## New test file", `Write the test file ${facts.testPath}`];
    if (facts.hasImportWork) {
        lines.push("No test imports the source file, because it does work on import. Write only one comment line in the test file that says so.");
        return lines;
    }
    lines.push(...formatUntestableBlock(facts.untestable));
    lines.push(...formatFunctionsToTestSection(facts));
    return lines;
}

function formatFunctionsToTestSection(facts: FixFacts): string[] {
    const hasFunctionsToTest = facts.functionsToTest.length > 0;
    if (hasFunctionsToTest)
        // return formatTestRules(facts.functionsToTest);
        return [...formatTestRules(facts.functionsToTest), ...getPythonTestRuleLines(facts)];
    return ["There is no function to test. Write only comment lines. Do not add a placeholder test."];
}

export function formatEditedFileLines(facts: FixFacts): string[] {
    const lines = [`Fix the style debt of one file: ${facts.sourcePath}`, "", "Edit only these files:", `- ${facts.sourcePath}`];
    const hasTestPath = facts.testPath !== undefined;
    if (hasTestPath)
        lines.push(`- ${facts.testPath}`);
    lines.push(...listPythonTestHelperLines(facts));
    // takeWork.ts gives the lines of a listed helper file to the job of this source file.
    const extension = extname(facts.sourcePath);
    const helperPath = join(dirname(facts.sourcePath), `${basename(facts.sourcePath, extension)}TestHelpers${extension}`);
    const isUnlistedHelperFile = existsSync(helperPath) && !lines.includes(`- ${helperPath}`);
    if (isUnlistedHelperFile)
        lines.push(`- ${helperPath}`);
    lines.push(...formatOutsideFileLines(facts));
    return lines;
}
