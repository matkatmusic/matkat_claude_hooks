// The parts of a fix prompt that only a Python file gets.
import { basename, dirname } from "node:path";
import type { FixFacts } from "./buildFixPrompt.ts";
import { DebtKind } from "./debtKinds.ts";

export function getPythonTestRuleLines(facts: FixFacts): string[] {
    const isPython = facts.sourcePath.endsWith(".py");
    if (!isPython)
        return [];
    return [
        "Write each test as a plain test_ function with assert. The test file holds only imports and test_ functions: no class, no other function, no variable, no main block.",
        "Put a helper in a file whose first line is # test-helpers, for example <name>TestHelpers.py.",
        "Write no test for a function that starts tmux, claude, a network call or a live model, or that reads standard input. Name each one in a # comment at the top of the test file.",
    ];
}

// The Python test rules tell a helper to put helpers in this file, so the helper must get to edit it.
export function listPythonTestHelperLines(facts: FixFacts): string[] {
    const hasNoRules = getPythonTestRuleLines(facts).length === 0;
    if (hasNoRules)
        return [];
    if (!facts.isNewTestFile)
        return [];
    if (facts.hasImportWork)
        return [];
    const hasNoFunctionToTest = facts.functionsToTest.length === 0;
    if (hasNoFunctionToTest)
        return [];
    return [`- ${dirname(facts.testPath!)}/${basename(facts.sourcePath, ".py")}TestHelpers.py`];
}

export function getPythonTestKeepLines(facts: FixFacts): string[] {
    const isPython = facts.sourcePath.endsWith(".py");
    if (!isPython)
        return [];
    // return ["When a removed test class gives two tests one name, stop. Write this one line in your report: left for you: <file>: <reason>"];
    return ["When a removed test class gives two tests one name, stop."];
}

export function getPythonTopLevelRuleLines(facts: FixFacts): string[] {
    const isPython = facts.sourcePath.endsWith(".py");
    if (!isPython)
        return [];
    if (facts.kind === DebtKind.TestForm)
        return [];
    return [
        "",
        "## Top-level variables",
        "Replace each top-level variable with a getter function (getName) and call it at every use.",
        "When a getter changes how the existing code behaves, do not guess. Keep the variable.",
        // "For each kept variable, end your final answer with one line: left for you: <file>:<name>: <reason>",
    ];
}
