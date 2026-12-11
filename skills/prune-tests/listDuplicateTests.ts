// Exact copies: tests with equal text that also import the same files. The first one stays.
import type { TestRecord } from "./listTests.ts";
import type { VerdictRecord } from "./readVerdicts.ts";

// The order of git ls-files: by character code, not by the alphabet of a language.
function compareTestPlaces(left: TestRecord, right: TestRecord): number {
    const isSameFile = left.file === right.file;
    if (isSameFile)
        return left.callStartLine - right.callStartLine;
    return left.file < right.file ? -1 : 1;
}

export function listDuplicateTests(tests: TestRecord[]): VerdictRecord[] {
    const firstTests = new Map<string, TestRecord>();
    const duplicates: VerdictRecord[] = [];
    for (const record of [...tests].sort(compareTestPlaces)) {
        // ponytail: equal text and imports; local helpers of the test file are not compared.
        const copyKey =JSON.stringify([record.fingerprint, record.importPaths]);
        const firstTest = firstTests.get(copyKey);
        if (firstTest === undefined) {
            firstTests.set(copyKey, record);
            continue;
        }
        duplicates.push({ file: record.file, testname: record.title, verdict: "prune", reason: `exact copy of ${firstTest.file}: ${firstTest.title}` });
    }
    return duplicates;
}
