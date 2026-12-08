// The fix prompt section that tells the helper to leave exported values alone.
import type { FixFacts } from "./buildFixPrompt.ts";

export function formatExportedValueSection(facts: FixFacts): string[] {
    const hasValues = facts.exportedValueNames.length > 0;
    if (!hasValues)
        return [];
    return ["", "## Exported values", `Do not change, move or rename these exported values. A later step fixes them: ${facts.exportedValueNames.join(", ")}`];
}
