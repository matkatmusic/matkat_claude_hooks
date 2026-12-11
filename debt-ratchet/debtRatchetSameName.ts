// Full scan only: adds one debt entry for each test whose name another test already has.
import { relative } from "node:path";
import { listFileRepeats, listSameNameTests, listTestsOfFiles } from "../skills/prune-tests/listSameNameTests.ts";
import type { TestRecord } from "../skills/prune-tests/listTests.ts";
import type { FileDebt } from "./debtCompute.ts";

function collectTestFileDebts(repoRoot: string, files: string[], debts: (FileDebt | undefined)[]): Map<string, FileDebt> {
    const testFileDebts = new Map<string, FileDebt>();
    for (let i = 0; i < files.length; i++) {
        const isTestSuffixFile = files[i].endsWith(".test.ts");
        const isSpecSuffixFile = files[i].endsWith(".spec.ts");
        const isTestFile = isTestSuffixFile || isSpecSuffixFile;
        if (isTestFile)
            testFileDebts.set(relative(repoRoot, files[i]), debts[i]!);
    }
    return testFileDebts;
}

function collectFirstFiles(tests: TestRecord[]): Map<string, string> {
    const firstFiles = new Map<string, string>();
    for (const record of tests) {
        const isNewTitle = !firstFiles.has(record.title);
        if (isNewTitle)
            firstFiles.set(record.title, record.file);
    }
    return firstFiles;
}

function addDebtEntry(debt: FileDebt, line: number, message: string): void {
    debt.lines.push(line);
    debt.eslintMessages!.push({ line, column: 1, message });
    debt.current += 1;
}

export function addSameNameDebts(repoRoot: string, files: string[], debts: (FileDebt | undefined)[]): void {
    const testFileDebts = collectTestFileDebts(repoRoot, files, debts);
    const { tests, unsupported } = listTestsOfFiles(repoRoot, [...testFileDebts.keys()].sort());
    const firstFiles = collectFirstFiles(tests);
    for (const record of listSameNameTests(tests)) {
        const message = `test name "${record.title}" is also in ${firstFiles.get(record.title)}: give this test a new name`;
        addDebtEntry(testFileDebts.get(record.file)!, record.callStartLine, message);
    }
    for (const entry of listFileRepeats(unsupported))
        addDebtEntry(testFileDebts.get(entry.file)!, entry.line, "a test name is two times in this file: give this test a new name");
}
