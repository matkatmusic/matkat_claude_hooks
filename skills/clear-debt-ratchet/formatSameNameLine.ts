// Tells a fix helper how to repair a test name that two tests share.
import type { FixFacts } from "./buildFixPrompt.ts";

export function formatSameNameLines(facts: FixFacts): string[] {
    let hasSameName = false;
    for (const entry of facts.eslintMessages) {
        // Both messages of debtRatchetSameName.ts end with this text.
        const isSameNameMessage = entry.message.endsWith("give this test a new name");
        if (isSameNameMessage)
            hasSameName = true;
    }
    if (!hasSameName)
        return [];
    return ["For a test name message: give the test a new name that no other test in this project has. Look for the new name with rg first. Change nothing else for this message."];
}
