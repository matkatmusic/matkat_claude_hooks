// Names the one helper file of a test file in the tests phase.
import { listTestFileMessages } from "./debtPhases.ts";
import type { FixFacts } from "./buildFixPrompt.ts";

// The two endings differ, so two test files in one folder never share a helper file.
function getTestHelperPath(testPath: string): string {
    return testPath.replace(/\.test\.ts$/, "TestHelpers.ts").replace(/\.spec\.ts$/, "SpecHelpers.ts");
}

export function formatTestHelperLines(facts: FixFacts): string[] {
    const formMessages = listTestFileMessages();
    let hasTestFormDebt = false;
    for (const entry of facts.eslintMessages) {
        const isFormMessage = formMessages.includes(entry.message);
        if (isFormMessage)
            hasTestFormDebt = true;
    }
    if (!hasTestFormDebt)
        return [];
    return [`- ${getTestHelperPath(facts.sourcePath)}: the one helper file that you can add or change, for code that two or more tests share. Its first line is // test-helpers. Add no other helper file.`];
}
