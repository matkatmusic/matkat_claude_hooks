// test-helpers
import type { FixFacts } from "./buildFixPrompt.ts";

export function createFixFacts(values: Partial<FixFacts>): FixFacts {
    return { sourcePath: "/repo/a.py", testPath: "/repo/test_a.py", checkCommand: "check", isNewTestFile: true, eslintMessages: [], verbs: [], exportedNames: [], hasArrayCallMessage: false, longLines: [], hasImportWork: false, functionsToTest: ["getA"], untestable: [], exportedValueNames: [], exportedFunctionsToName: [], flaggedExportedValueNames: [], ...values };
}
