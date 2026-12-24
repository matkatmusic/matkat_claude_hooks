// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// import type { FixFacts } from "./buildFixPrompt.ts";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";

export function createFixFacts(values: Partial<FixFacts>): FixFacts {
    // return { sourcePath: "/repo/a.py", testPath: "/repo/test_a.py", checkCommand: "check", isNewTestFile: true, eslintMessages: [], verbs: [], exportedNames: [], hasArrayCallMessage: false, longLines: [], hasImportWork: false, functionsToTest: ["getA"], untestable: [], exportedValueNames: [], exportedFunctionsToName: [], flaggedExportedValueNames: [], ...values };
    return { sourcePath: "/repo/a.py", testPath: "/repo/test_a.py", checkCommand: "check", isNewTestFile: true, eslintMessages: [], verbs: [], exportedNames: [], hasArrayCallMessage: false, hasConditionMessage: false, hasInlineFunctionMessage: false, longLines: [], hasImportWork: false, functionsToTest: ["getA"], untestable: [], exportedValueNames: [], exportedFunctionsToName: [], flaggedExportedValueNames: [], ...values };
}

export function collectFactsOfMessage(fileName: string, message: string): FixFacts {
    const projectTop = mkdtempSync(join(tmpdir(), "fix-facts-"));
    // The fact reader needs a git repo.
    spawnSync("git", ["init", projectTop]);
    const sourcePath = join(projectTop, fileName);
    writeFileSync(sourcePath, "x\n");
    const detail = { missingTest: false, longCommentLines: [], eslintLines: [], lineCount: 1,eslintMessages: [{ line: 1, column: 1, message }] };
    return collectFixFacts(sourcePath, projectTop, detail, undefined, []);
}
