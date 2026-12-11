// test-helpers

// Builds a small mod in a test repo.
import type { LoadFailure } from "./parseModTestOutput.ts";
import { createSplitRepo } from "./splitTestHelper.ts";

export function createModFiles(): Record<string, string> {
    return {
        "mod/.claude-plugin/plugin.json": "{\"name\":\"mini\",\"version\":\"1.0.0\",\"description\":\"mini\"}",
        "mod/hooks/hooks.json": "{\"modules\":[\"./register.ts\"]}",
        "mod/hooks/register.ts": "export default function register() {}\n",
        "mod/hooks/types.ts": "export interface Call { a: number }\n",
        "mod/hooks/helpers.test.ts": "import { test, expect } from 'claude-code/testing';\nimport { getOne } from './helpers.ts';\ntest('one', () => { expect(getOne()).toBe(1); });\n",
        "mod/hooks/helpers.ts": "export function getOne() { return 1; }\n",
    };
}

export function createModRepo(files: Record<string, string>): string {
    return createSplitRepo({ ...createModFiles(), ...files });
}

// A value import of a type: tsc passes it, the mod loader does not.
export function getBadImportText(): string {
    return "import { Call } from './types.ts';\nexport const call: Call = { a: 1 };\n";
}

export function listFailedPaths(failures: LoadFailure[]): string[] {
    const filePaths: string[] = [];
    for (const failure of failures)
        filePaths.push(failure.filePath);
    return filePaths;
}
