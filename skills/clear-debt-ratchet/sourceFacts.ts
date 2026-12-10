// Facts that the TypeScript checker reads from a source file, for the fix prompt.
import { resolve } from "node:path";
import type ts from "typescript";
import { CallTracer } from "./callTracer.ts";
import type { Compiler } from "./callOrigins.ts";
import { listExportedFunctions, type ExportedFunction } from "./exportedFunctions.ts";
import { listExportedValues, type ExportedValue } from "./exportedValues.ts";

// The first reason of a function wins, so the certain reasons come first.
export enum BlockReason {
    Blocked = "starts tmux, claude, a network call or a live model",
    Stdin = "reads standard input",
    UnnamedProgram = "starts a program the script could not name",
    Untraced = "calls code the script could not trace",
}

export interface UntestableFunction {
    functionName: string;
    reason: BlockReason;
}

export interface SourceFacts {
    exportedNames: string[];
    untestable: UntestableFunction[];
    hasBlockedInitializer: boolean;
    exportedValues: ExportedValue[];
}

export interface SourceProgram {
    typescript: typeof ts;
    program: ts.Program;
}

function loadTypescript(): typeof ts {
    return require("typescript");
}

export function loadSourceProgram(filePaths: string[]): SourceProgram {
    const typescript = loadTypescript();
    const program = typescript.createProgram(filePaths, {
        allowJs: true,
        noEmit: true,
        target: typescript.ScriptTarget.ES2022,
        module: typescript.ModuleKind.ESNext,
        moduleResolution: typescript.ModuleResolutionKind.Bundler,
        allowImportingTsExtensions: true,
        skipLibCheck: true,
        // The traced repo may have no types of its own.
        typeRoots: [resolve(import.meta.dirname, "../../node_modules/@types")],
        types: ["bun"],
    });
    return { typescript, program };
}

function findReason(compiler: Compiler, exported: ExportedFunction): BlockReason | undefined {
    const tracer = new CallTracer(compiler);
    for (const node of exported.nodes)
        tracer.scanExport(node);
    for (const reason of Object.values(BlockReason)) {
        const hasReason = tracer.reasons.has(reason);
        if (hasReason)
            return reason;
    }
    return undefined;
}

function containsBlockedInitializer(compiler: Compiler, sourceFile: ts.SourceFile): boolean {
    const tracer = new CallTracer(compiler, true);
    for (const statement of sourceFile.statements) {
        const isVariable = compiler.typescript.isVariableStatement(statement);
        if (isVariable)
            tracer.scanNode(statement, new Map());
    }
    return tracer.reasons.has(BlockReason.Blocked);
}

export function listSourceFacts(source: SourceProgram, filePath: string): SourceFacts {
    const sourceFile = source.program.getSourceFile(filePath);
    if (sourceFile === undefined)
        throw new Error(`The TypeScript program does not hold ${filePath}`);
    const compiler: Compiler = { typescript: source.typescript, checker: source.program.getTypeChecker() };
    const exportedNames: string[] = [];
    const untestable: UntestableFunction[] = [];
    for (const exported of listExportedFunctions(compiler, sourceFile)) {
        exportedNames.push(exported.functionName);
        const reason = findReason(compiler, exported);
        if (reason !== undefined)
            untestable.push({ functionName: exported.functionName, reason });
    }
    return { exportedNames, untestable, hasBlockedInitializer: containsBlockedInitializer(compiler, sourceFile), exportedValues: listExportedValues(sourceFile) };
}
