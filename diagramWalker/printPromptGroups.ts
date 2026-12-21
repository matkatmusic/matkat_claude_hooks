#!/usr/bin/env bun
// Usage: bun printPromptGroups.ts <helperCount> <repoFolder> <promptFiles>. Prints the groups of prompt files, one group for each helper chat.
import { listPromptGroups } from "../skills/clear-debt-ratchet/listPromptGroups.ts";
import { readListLines } from "./readListLines.ts";

function main(): void {
    const [helperCount, repoFolder, promptFiles] = process.argv.slice(2);
    const hasMissingArgument = helperCount === undefined || repoFolder === undefined || promptFiles === undefined;
    if (hasMissingArgument)
        throw new Error("Usage: bun printPromptGroups.ts <helperCount> <repoFolder> <promptFiles>");
    const groupText = listPromptGroups(helperCount, repoFolder, readListLines(promptFiles));
    if (groupText !== "")
        console.log(groupText);
}

if (import.meta.main)
    main();
