// test-helpers
// Fixtures for the callOrigins tests: a small source file loaded with the checker.
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import type ts from "typescript";
import type { Compiler } from "./callOrigins.ts";
import { loadSourceProgram } from "./sourceFacts.ts";

export interface Fixture {
    compiler: Compiler;
    sourceFile: ts.SourceFile;
}

// Writes a.ts and the other files into a new folder, and loads a.ts with the checker.
export function createFixture(source: string, otherFiles: Record<string, string> = {}): Fixture {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/call origins-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    const { typescript, program } = loadSourceProgram([`${folder}/a.ts`]);
    const sourceFile = program.getSourceFile(`${folder}/a.ts`);
    if (sourceFile === undefined)
        throw new Error(`The program does not hold ${folder}/a.ts`);
    return { compiler: { typescript, checker: program.getTypeChecker() }, sourceFile };
}

function listAllNodes(fixture: Fixture): ts.Node[] {
    const nodes: ts.Node[] = [];
    const collectNode = (node: ts.Node): void => {
        nodes.push(node);
        fixture.compiler.typescript.forEachChild(node, collectNode);
    };
    collectNode(fixture.sourceFile);
    return nodes;
}

export function findVariableDeclarationOf(fixture: Fixture, name: string): ts.VariableDeclaration {
    for (const node of listAllNodes(fixture)) {
        const isVariable = fixture.compiler.typescript.isVariableDeclaration(node);
        if (isVariable) {
            const isNamed = node.name.getText() === name;
            if (isNamed)
                return node;
        }
    }
    throw new Error(`The source has no variable named ${name}`);
}

export function findInitializerOf(fixture: Fixture, name: string): ts.Expression {
    const initializer = findVariableDeclarationOf(fixture, name).initializer;
    if (initializer === undefined)
        throw new Error(`The variable ${name} has no initializer`);
    return initializer;
}

export function findLastIdentifier(fixture: Fixture, name: string): ts.Identifier {
    let lastIdentifier: ts.Identifier | undefined = undefined;
    for (const node of listAllNodes(fixture)) {
        const isIdentifier = fixture.compiler.typescript.isIdentifier(node);
        if (isIdentifier) {
            const isNamed = node.text === name;
            if (isNamed)
                lastIdentifier = node;
        }
    }
    if (lastIdentifier === undefined)
        throw new Error(`The source has no name ${name}`);
    return lastIdentifier;
}

export function findLastOfKind(fixture: Fixture, kind: ts.SyntaxKind): ts.Node {
    let lastNode: ts.Node | undefined = undefined;
    for (const node of listAllNodes(fixture)) {
        const isKind = node.kind === kind;
        if (isKind)
            lastNode = node;
    }
    if (lastNode === undefined)
        throw new Error(`The source has no node of kind ${kind}`);
    return lastNode;
}

export function createSubjectFixture(preface: string, initializerText: string, otherFiles: Record<string, string> = {}): Fixture {
    return createFixture(`${preface}const subject = ${initializerText};\n`, otherFiles);
}
