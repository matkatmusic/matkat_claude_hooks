// test-helpers
// Fixtures for the call tracer tests: they load a source file and find nodes in it.
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import type ts from "typescript";
import type { Compiler } from "./callOrigins.ts";
import { CallTracer } from "./callTracer.ts";
import { loadSourceProgram } from "./sourceFacts.ts";

export interface Fixture {
    compiler: Compiler;
    sourceFile: ts.SourceFile;
}

export function getSpawnImport(): string {
    return 'import { spawnSync } from "node:child_process";\n';
}

// Writes a.ts into a new folder, and loads it with the checker.
export function createFixture(source: string): Fixture {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/call tracer-`));
    writeFileSync(`${folder}/a.ts`, source);
    const { typescript, program } = loadSourceProgram([`${folder}/a.ts`]);
    const sourceFile = program.getSourceFile(`${folder}/a.ts`);
    if (sourceFile === undefined)
        throw new Error(`The program does not hold ${folder}/a.ts`);
    return { compiler: { typescript, checker: program.getTypeChecker() }, sourceFile };
}

export function createTracer(fixture: Fixture, runsOnImport: boolean = false): CallTracer {
    return new CallTracer(fixture.compiler, runsOnImport);
}

function listAllNodes(fixture: Fixture): ts.Node[] {
    const nodes: ts.Node[] = [];
    const collectNodeAndChildren = (node: ts.Node): void => {
        nodes.push(node);
        fixture.compiler.typescript.forEachChild(node, collectNodeAndChildren);
    };
    collectNodeAndChildren(fixture.sourceFile);
    return nodes;
}

export function findFunctionDeclaration(fixture: Fixture, name: string): ts.FunctionDeclaration {
    for (const node of listAllNodes(fixture)) {
        const isFunction = fixture.compiler.typescript.isFunctionDeclaration(node);
        if (isFunction) {
            const isNamed = node.name?.text === name;
            if (isNamed)
                return node;
        }
    }
    throw new Error(`The source has no function named ${name}`);
}

export function findClassDeclaration(fixture: Fixture, name: string): ts.ClassDeclaration {
    for (const node of listAllNodes(fixture)) {
        const isClass = fixture.compiler.typescript.isClassDeclaration(node);
        if (isClass) {
            const isNamed = node.name?.text === name;
            if (isNamed)
                return node;
        }
    }
    throw new Error(`The source has no class named ${name}`);
}

export function findInitializerOf(fixture: Fixture, name: string): ts.Expression {
    for (const node of listAllNodes(fixture)) {
        const isVariable = fixture.compiler.typescript.isVariableDeclaration(node);
        if (isVariable) {
            const isNamed = node.name.getText() === name;
            if (isNamed)
                return node.initializer!;
        }
    }
    throw new Error(`The source has no variable named ${name}`);
}

export function findCallArguments(fixture: Fixture, variableName: string): readonly ts.Expression[] {
    const call = findInitializerOf(fixture, variableName) as ts.CallExpression;
    return call.arguments;
}

export function findMemberOfKind(classDeclaration: ts.ClassDeclaration, kind: ts.SyntaxKind): ts.ClassElement {
    for (const member of classDeclaration.members) {
        const isKind = member.kind === kind;
        if (isKind)
            return member;
    }
    throw new Error(`The class has no member of kind ${kind}`);
}

export function findLastStatement(fixture: Fixture): ts.Statement {
    const statements = fixture.sourceFile.statements;
    return statements[statements.length - 1];
}
