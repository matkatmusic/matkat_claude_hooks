// test-helpers
import { listTestsInFile, type TestList, type TestRecord } from "./listTests.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";

export function listSourceTests(sourceLines: string[]): TestList {
    const repoRoot = createRepo({ "a.test.ts": sourceLines.join("\n") });
    return listTestsInFile(repoRoot, "a.test.ts");
}

export function listUnsupportedWhys(sourceLines: string[]): string[] {
    const whys: string[] = [];
    for (const entry of listSourceTests(sourceLines).unsupported)
        whys.push(entry.why);
    return whys;
}

export function getOnlyRecord(sourceLines: string[]): TestRecord {
    const [record, ...others] = listSourceTests(sourceLines).tests;
    const isOnly = record !== undefined && others.length === 0;
    if (!isOnly)
        throw new Error("the source must hold exactly one supported test");
    return record;
}

export function formatLineRanges(record: TestRecord): string {
    const callRange = `${record.callStartLine}-${record.callEndLine}`;
    return `${callRange} ${record.functionStartLine}-${record.functionEndLine}`;
}
