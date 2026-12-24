// Full scan only: adds one debt entry for each test whose name another test already has.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
// import { relative } from "node:path";
import { relative, resolve } from "node:path";
import { listFileRepeats, listSameNameTests, listTestsOfFiles } from "../skills/prune-tests/listSameNameTests.ts";
import type { TestRecord } from "../skills/prune-tests/listTests.ts";
import type { FileDebt } from "./debtCompute.ts";
import { getPythonCommand, listUnparsedPythonPaths } from "./debtPython.ts";
import { isPythonTestFile } from "./debtPythonTestFile.ts";

type NamedTest = Pick<TestRecord, "file" | "title" | "callStartLine">;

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

function collectPythonTestFileDebts(repoRoot: string, files: string[], debts: (FileDebt | undefined)[]): Map<string, FileDebt> {
    const testFileDebts = new Map<string, FileDebt>();
    for (let i = 0; i < files.length; i++) {
        const isTestFile = isPythonTestFile(files[i]);
        if (isTestFile)
            testFileDebts.set(relative(repoRoot, files[i]), debts[i]!);
    }
    return testFileDebts;
}

// function collectFirstFiles(tests: TestRecord[]): Map<string, string> {
function collectFirstFiles(tests: NamedTest[]): Map<string, string> {
    const firstFiles = new Map<string, string>();
    for (const record of tests) {
        const isNewTitle = !firstFiles.has(record.title);
        if (isNewTitle)
            firstFiles.set(record.title, record.file);
    }
    return firstFiles;
}

export function addDebtEntry(debt: FileDebt, line: number, message: string): void {
    debt.lines.push(line);
    debt.eslintMessages!.push({ line, column: 1, message });
    debt.current += 1;
}

function addRepeatDebts(tests: NamedTest[], testFileDebts: Map<string, FileDebt>): void {
    const firstFiles = collectFirstFiles(tests);
    for (const record of listSameNameTests(tests)) {
        const message = `test name "${record.title}" is also in ${firstFiles.get(record.title)}: give this test a new name`;
        addDebtEntry(testFileDebts.get(record.file)!, record.callStartLine, message);
    }
}

function readParsedPythonTexts(repoRoot: string, files: string[]): Record<string, string> {
    const paths: string[] = [];
    for (const file of files)
        paths.push(resolve(repoRoot, file));
    const unparsedPaths = new Set(listUnparsedPythonPaths(paths));
    const texts: Record<string, string> = {};
    for (let i = 0; i < files.length; i++) {
        const isUnparsed = unparsedPaths.has(paths[i]);
        if (!isUnparsed)
            texts[files[i]] = readFileSync(paths[i], "utf8");
    }
    return texts;
}

function executePythonNameLister(texts: Record<string, string>): Record<string, { name: string; line: number }[]> {
    const [command, ...commandArguments] = getPythonCommand();
    const listerPath = resolve(import.meta.dirname, "listPythonTestNames.py");
    // this cwd keeps the uv settings of the target project out
    const result = spawnSync(command, [...commandArguments, "-B", listerPath], { cwd: import.meta.dirname, encoding: "utf8", input: JSON.stringify({ texts }), maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
        throw result.error;
    if (result.status !== 0)
        throw new Error(result.stderr);
    return JSON.parse(result.stdout);
}

function collectFirstDefLines(fileTests: { name: string; line: number }[]): Map<string, number> {
    const firstLines = new Map<string, number>();
    for (const { name, line } of fileTests) {
        const isNewName = !firstLines.has(name);
        if (isNewName)
            firstLines.set(name, line);
    }
    return firstLines;
}

function listPythonTests(repoRoot: string, files: string[]): NamedTest[] {
    const texts = readParsedPythonTexts(repoRoot, files);
    const testsByFile = executePythonNameLister(texts);
    const tests: NamedTest[] = [];
    for (const [file, fileTests] of Object.entries(testsByFile)) {
        // A repeat inside one file is already ruff F811.
        for (const [title, callStartLine] of collectFirstDefLines(fileTests))
            tests.push({ file, title, callStartLine });
    }
    return tests;
}

function addPythonSameNameDebts(repoRoot: string, files: string[], debts: (FileDebt | undefined)[]): void {
    const testFileDebts = collectPythonTestFileDebts(repoRoot, files, debts);
    // with no Python test file, start no uv
    if (testFileDebts.size === 0)
        return;
    const tests = listPythonTests(repoRoot, [...testFileDebts.keys()].sort());
    addRepeatDebts(tests, testFileDebts);
}

export function addSameNameDebts(repoRoot: string, files: string[], debts: (FileDebt | undefined)[]): void {
    const testFileDebts = collectTestFileDebts(repoRoot, files, debts);
    const { tests, unsupported } = listTestsOfFiles(repoRoot, [...testFileDebts.keys()].sort());
    addRepeatDebts(tests, testFileDebts);
    for (const entry of listFileRepeats(unsupported))
        addDebtEntry(testFileDebts.get(entry.file)!, entry.line, "a test name is two times in this file: give this test a new name");
    addPythonSameNameDebts(repoRoot, files, debts);
}
