// Names the one helper file of a test file in the tests phase.
import { listTestFileMessages } from "./debtPhases.ts";
import { DebtKind, getDebtKindOfMessage } from "./debtKinds.ts";
import type { FixFacts } from "./buildFixPrompt.ts";

// The two endings differ, so two test files in one folder never share a helper file.
export function getTestHelperPath(testPath: string): string {
    // return testPath.replace(/\.test\.ts$/, "TestHelpers.ts").replace(/\.spec\.ts$/, "SpecHelpers.ts");
    const typescriptHelperPath = testPath.replace(/\.test\.ts$/, "TestHelpers.ts").replace(/\.spec\.ts$/, "SpecHelpers.ts");
    return typescriptHelperPath.replace(/\/test_([^/]*)\.py$/, "/$1TestHelpers.py");
}

function containsHelperDebt(facts: FixFacts): boolean {
    const formMessages = listTestFileMessages();
    // let hasTestFormDebt = false;
    let hasHelperDebt = false;
    const isTestSource = getTestHelperPath(facts.sourcePath) !== facts.sourcePath;
    for (const entry of facts.eslintMessages) {
        const isFormMessage = formMessages.includes(entry.message);
        if (isFormMessage)
            // hasTestFormDebt = true;
            hasHelperDebt = true;
        const isLongFunction = getDebtKindOfMessage(entry.message) === DebtKind.LongFunction;
        if (isLongFunction && isTestSource)
            hasHelperDebt = true;
    }
    return hasHelperDebt;
}

export function formatTestHelperLines(facts: FixFacts): string[] {
    // if (!hasTestFormDebt)
    if (!containsHelperDebt(facts))
        return [];
    const isPythonTest = facts.sourcePath.endsWith(".py");
    const helperMark = isPythonTest ? "# test-helpers" : "// test-helpers";
    // return [`- ${getTestHelperPath(facts.sourcePath)}: the one helper file that you can add or change, for code that two or more tests share. Its first line is // test-helpers. Add no other helper file.`];
    // return [`- ${getTestHelperPath(facts.sourcePath)}: the one helper file that you can add or change, for code that a test file cannot hold. Its first line is ${helperMark}. Add no other helper file.`];
    return [`- ${getTestHelperPath(facts.sourcePath)}: the one helper file that you can add or change, for code that a test file cannot hold. Its first line is ${helperMark}. Add no other helper file. When it already exists, change it and do not stop.`];
}
