// Lists the tests of one test file with their line numbers, by the TypeScript parser.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { getTestFunction, isTestCall, type SupportedCall } from "./testCallReader.ts";
import { readTestNode } from "./testCallReaderPart2.ts";
import { computeFingerprint, getLineRange, containsLineSeparator, isAloneOnItsLines, listImportPaths, listNodes } from "./testSourceNodes.ts";

export interface TestRecord {
    file: string;
    title: string;
    callStartLine: number;
    callEndLine: number;
    functionName: string;
    // 0 when the test is inline, or when the function must stay.
    functionStartLine: number;
    functionEndLine: number;
    fingerprint: string;
    importPaths: string[];
}

export interface UnsupportedTest {
    file: string;
    line: number;
    why: string;
}

export interface TestList {
    tests: TestRecord[];
    unsupported: UnsupportedTest[];
}

interface ReadCalls {
    supported: SupportedCall[];
    unsupported: UnsupportedTest[];
}

function readTestCalls(nodes: ts.Node[], source: ts.SourceFile): ReadCalls {
    const supported: SupportedCall[] = [];
    const unsupported: UnsupportedTest[] = [];
    for (const node of nodes) {
        const call = readTestNode(node, source);
        if (call === undefined)
            continue;
        if (typeof call === "string")
            unsupported.push({ file: source.fileName, line: getLineRange(node)[0], why: call });
        else
            supported.push(call);
    }
    return { supported, unsupported };
}

// Two tests with one title in one file cannot be told apart by file and title.
function removeSameTitles(calls: ReadCalls, file: string): ReadCalls {
    const titleCounts = new Map<string, number>();
    for (const call of calls.supported)
        titleCounts.set(call.title, (titleCounts.get(call.title) ?? 0) + 1);
    const supported: SupportedCall[] = [];
    const unsupported = [...calls.unsupported];
    for (const call of calls.supported) {
        const isOnlyTitle = titleCounts.get(call.title) === 1;
        if (isOnlyTitle)
            supported.push(call);
        else
            unsupported.push({ file, line: getLineRange(call.statement)[0], why: "same title two times in this file" });
    }
    return { supported, unsupported };
}

function listTestArguments(calls: SupportedCall[]): Set<ts.Node> {
    const testArguments = new Set<ts.Node>();
    for (const call of calls) {
        for (const node of listNodes(call.statement)) {
            const isTest = isTestCall(node);
            if (isTest)
                testArguments.add(getTestFunction(node)!);
        }
    }
    return testArguments;
}

// The function may be turned off only when each use of its name is a listed test call.
function isOnlyForTests(declaration: ts.FunctionDeclaration, nodes: ts.Node[], calls: SupportedCall[]): boolean {
    const allowed = listTestArguments(calls);
    for (const node of nodes) {
        const isSameName = ts.isIdentifier(node) && node.text === declaration.name!.text;
        const isDeclaredName = ts.isFunctionDeclaration(node.parent ?? node);
        const isOtherUse = isSameName && !isDeclaredName && !allowed.has(node);
        if (isOtherUse)
            return false;
    }
    return true;
}

function isFunctionRemovable(declaration: ts.FunctionDeclaration, nodes: ts.Node[], calls: SupportedCall[]): boolean {
    const isExported = (ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Export) !== 0;
    if (isExported)
        return false;
    const hasSeparator = containsLineSeparator(declaration);
    if (hasSeparator)
        return false;
    const isAlone = isAloneOnItsLines(declaration, declaration.getSourceFile());
    if (!isAlone)
        return false;
    return isOnlyForTests(declaration, nodes, calls);
}

type LineFields = Pick<TestRecord, "callStartLine" | "callEndLine" | "functionStartLine" | "functionEndLine">;

function buildLineFields(call: SupportedCall, nodes: ts.Node[], calls: SupportedCall[]): LineFields {
    const declaration = call.declaration;
    const [callStartLine, callEndLine] = getLineRange(call.statement);
    const hasRange = declaration !== undefined && isFunctionRemovable(declaration, nodes, calls);
    const [functionStartLine, functionEndLine] = hasRange ? getLineRange(declaration) : [0, 0];
    return { callStartLine, callEndLine, functionStartLine, functionEndLine };
}

function buildRecord(call: SupportedCall, nodes: ts.Node[], calls: SupportedCall[], filePath: string): TestRecord {
    const source = call.statement.getSourceFile();
    return {
        file: source.fileName,
        title: call.title,
        functionName: call.declaration?.name?.text ?? "",
        fingerprint: computeFingerprint(call.body, source),
        importPaths: listImportPaths(nodes, filePath),
        ...buildLineFields(call, nodes, calls),
    };
}

export function listTestsInFile(repoRoot: string, file: string): TestList {
    const filePath = `${repoRoot}/${file}`;
    const source = ts.createSourceFile(file, readFileSync(filePath, "utf8"), ts.ScriptTarget.Latest, true);
    const nodes = listNodes(source);
    const calls = removeSameTitles(readTestCalls(nodes, source), file);
    const tests: TestRecord[] = [];
    for (const call of calls.supported)
        tests.push(buildRecord(call, nodes, calls.supported, filePath));
    return { tests, unsupported: calls.unsupported };
}
