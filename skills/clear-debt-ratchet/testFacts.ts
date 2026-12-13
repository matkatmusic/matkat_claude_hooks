// Reads the live, off and commented-out tests of TypeScript and Python file texts.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, resolve } from "node:path";
import { isPythonFile, listUnparsedPythonPaths } from "../../debt-ratchet/debtPython.ts";
import { isPythonTestFile } from "../../debt-ratchet/debtPythonTestFile.ts";
import { listCommentRanges } from "./commentRanges.ts";
import { executePythonScript } from "./executePythonScript.ts";
import type { FileTexts } from "./testGuard.ts";
import type { LiveTest } from "./testNames.ts";
import { listCommentedTitles, listLiveTests, listOffTitles } from "./testNamesPart2.ts";

export interface TestFacts {
    liveTests: LiveTest[];
    offTitles: string[];
    commentedTitles: string[];
}

interface PythonTestName {
    name: string;
    isOff?: boolean;
}

// The old texts are not on disk: ruff reads a temporary copy of each.
function listUnparsedTextPaths(texts: FileTexts): string[] {
    const folder = mkdtempSync(`${tmpdir()}/test facts-`);
    const copies = new Map<string, string>();
    for (const [filePath, text] of Object.entries(texts)) {
        const copyPath = `${folder}/${copies.size}_${basename(filePath)}`;
        writeFileSync(copyPath, text);
        copies.set(copyPath, filePath);
    }
    const unparsedPaths: string[] = [];
    for (const copyPath of listUnparsedPythonPaths([...copies.keys()]))
        unparsedPaths.push(copies.get(copyPath)!);
    rmSync(folder, { recursive: true });
    return unparsedPaths;
}

// A text that does not parse holds no test.
function selectParsedTexts(texts: FileTexts): FileTexts {
    const unparsedPaths = listUnparsedTextPaths(texts);
    const parsedTexts: FileTexts = {};
    for (const [filePath, text] of Object.entries(texts)) {
        const isParsed = !unparsedPaths.includes(filePath);
        if (isParsed)
            parsedTexts[filePath] = text;
    }
    return parsedTexts;
}

function listPythonCommentedTitles(filePath: string, text: string): string[] {
    const titles = new Set<string>();
    for (const [start, end] of listCommentRanges(filePath, text)) {
        for (const match of text.slice(start, end).matchAll(/def\s+(test\w*)/g))
            titles.add(match[1]);
    }
    return [...titles];
}

function createPythonFacts(filePath: string, text: string, testNames: PythonTestName[]): TestFacts {
    const facts: TestFacts = { liveTests: [], offTitles: [], commentedTitles: listPythonCommentedTitles(filePath, text) };
    for (const { name, isOff } of testNames) {
        const title = name.slice(name.lastIndexOf(".") + 1);
        if (isOff)
            facts.offTitles.push(title);
        else
            facts.liveTests.push({ name, title });
    }
    return facts;
}

// One Python run for all the test files.
function listPythonTestNames(texts: FileTexts): Record<string, PythonTestName[]> {
    const testTexts: FileTexts = {};
    for (const [filePath, text] of Object.entries(texts)) {
        const isTestFile = isPythonTestFile(filePath);
        if (isTestFile)
            testTexts[filePath] = text;
    }
    const hasNoTestFile = Object.keys(testTexts).length === 0;
    if (hasNoTestFile)
        return {};
    const listerPath = resolve(import.meta.dirname, "../../debt-ratchet/listPythonTestNames.py");
    return executePythonScript<Record<string, PythonTestName[]>>(listerPath, { texts: selectParsedTexts(testTexts) });
}

// A file that is not test_*.py holds no test.
function readPythonTestFacts(texts: FileTexts): Record<string, TestFacts> {
    const testNames = listPythonTestNames(texts);
    const facts: Record<string, TestFacts> = {};
    for (const [filePath, text] of Object.entries(texts)) {
        const isTestFile = isPythonTestFile(filePath);
        facts[filePath] = isTestFile ? createPythonFacts(filePath, text, testNames[filePath] ?? []) : { liveTests: [], offTitles: [], commentedTitles: [] };
    }
    return facts;
}

export function readTestFacts(texts: FileTexts): Record<string, TestFacts> {
    const facts: Record<string, TestFacts> = {};
    const pythonTexts: FileTexts = {};
    for (const [filePath, text] of Object.entries(texts)) {
        const isPython = isPythonFile(filePath);
        if (isPython)
            pythonTexts[filePath] = text;
        else
            facts[filePath] = { liveTests: listLiveTests(text), offTitles: listOffTitles(text), commentedTitles: listCommentedTitles(text) };
    }
    return { ...facts, ...readPythonTestFacts(pythonTexts) };
}
