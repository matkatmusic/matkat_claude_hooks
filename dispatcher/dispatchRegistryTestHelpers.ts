// test-helpers
import { readSettings, getHooks, getDispatcherDirectory } from "../shared/settings.ts";

export function findBlockNpmTestMatcher(): string | undefined {
    let blockNpmTestMatcher: string | undefined = undefined;
    for (const entry of getHooks(readSettings(getDispatcherDirectory()))) {
        const isPreToolUse = entry.event === "PreToolUse";
        const isBlockNpmTest = entry.command[entry.command.length - 1].endsWith("blockNpmTest.ts");
        if (isPreToolUse) {
            if (isBlockNpmTest)
                blockNpmTestMatcher = entry.matcher;
        }
    }
    return blockNpmTestMatcher;
}

export function findDiagramCheckMatcher(): string | undefined {
    let diagramCheckMatcher: string | undefined = undefined;
    for (const entry of getHooks(readSettings(getDispatcherDirectory()))) {
        const isDiagramCheck = entry.command[entry.command.length - 1].endsWith("checkDiagramFile.ts");
        if (isDiagramCheck)
            diagramCheckMatcher = entry.matcher;
    }
    return diagramCheckMatcher;
}
