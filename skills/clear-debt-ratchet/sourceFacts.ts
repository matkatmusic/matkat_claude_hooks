// Facts that the TypeScript checker reads from a source file, for the fix prompt.
import { resolve } from "node:path";
import type ts from "typescript";
import { CallTracer } from "./callTracer.ts";
import { getSymbol, type Compiler } from "./callOrigins.ts";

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
}

export interface SourceProgram {
    typescript: typeof ts;
    program: ts.Program;
}

interface ExportedFunction {
    functionName: string;
    // A function, or the class of a method.
    nodes: ts.Node[];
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

function isHiddenMember(compiler: Compiler, member: ts.ClassElement): boolean {
    const { typescript } = compiler;
    const flags = typescript.getCombinedModifierFlags(member as ts.Declaration);
    const isRestricted = (flags & (typescript.ModifierFlags.Private | typescript.ModifierFlags.Protected)) !== 0;
    if (member.name === undefined)
        return isRestricted;
    const isHashName = typescript.isPrivateIdentifier(member.name);
    const isHidden = isRestricted || isHashName;
    return isHidden;
}

function listClassMethods(compiler: Compiler, name: string, declaration: ts.ClassLikeDeclaration): ExportedFunction[] {
    const methods: ExportedFunction[] = [];
    for (const member of declaration.members) {
        const isMethod = compiler.typescript.isMethodDeclaration(member);
        if (!isMethod)
            continue;
        const hasBody = member.body !== undefined;
        if (!hasBody)
            continue;
        const isHidden = isHiddenMember(compiler, member);
        if (!isHidden)
            methods.push({ functionName: `${name}.${member.name.getText()}`, nodes: [declaration, member] });
    }
    return methods;
}

function findFunctionNode(compiler: Compiler, node: ts.Node): ts.Node | undefined {
    const { typescript } = compiler;
    const isMethod = typescript.isMethodDeclaration(node);
    if (isMethod)
        return node;
    const isAssignment = typescript.isPropertyAssignment(node);
    if (isAssignment)
        return findFunctionNode(compiler, node.initializer);
    const isArrow = typescript.isArrowFunction(node);
    const isFunctionExpression = typescript.isFunctionExpression(node);
    const isInline = isArrow || isFunctionExpression;
    if (isInline)
        return node;
    const isIdentifier = typescript.isIdentifier(node);
    const isShorthand = typescript.isShorthandPropertyAssignment(node);
    const isReference = isIdentifier || isShorthand;
    if (!isReference)
        return undefined;
    const symbol = isIdentifier ? getSymbol(compiler, node) : compiler.checker.getShorthandAssignmentValueSymbol(node);
    const declaration = symbol?.valueDeclaration;
    if (declaration === undefined)
        return undefined;
    const isFunction = typescript.isFunctionDeclaration(declaration);
    if (isFunction)
        return declaration;
    const isVariable = typescript.isVariableDeclaration(declaration);
    const initializer = isVariable ? (declaration as ts.VariableDeclaration).initializer : undefined;
    return initializer === undefined ? undefined : findFunctionNode(compiler, initializer);
}

function listObjectFunctions(compiler: Compiler, name: string, object: ts.ObjectLiteralExpression): ExportedFunction[] {
    const functions: ExportedFunction[] = [];
    for (const property of object.properties) {
        const node = findFunctionNode(compiler, property);
        if (node !== undefined)
            functions.push({ functionName: `${name}.${property.name!.getText()}`, nodes: [node] });
    }
    return functions;
}

function listValueFunctions(compiler: Compiler, name: string, value: ts.Expression): ExportedFunction[] {
    const { typescript } = compiler;
    const isObject = typescript.isObjectLiteralExpression(value);
    if (isObject)
        return listObjectFunctions(compiler, name, value);
    const isClass = typescript.isClassExpression(value);
    if (isClass)
        return listClassMethods(compiler, name, value);
    const node = findFunctionNode(compiler, value);
    return node === undefined ? [] : [{ functionName: name, nodes: [node] }];
}

function listDeclarationFunctions(compiler: Compiler, exportName: string, declaration: ts.Declaration): ExportedFunction[] {
    const { typescript } = compiler;
    const ownName = (declaration as ts.FunctionDeclaration).name?.getText();
    const name = exportName === "default" ? ownName ?? exportName : exportName;
    const isFunction = typescript.isFunctionDeclaration(declaration);
    if (isFunction)
        return declaration.body === undefined ? [] : [{ functionName: name, nodes: [declaration] }];
    const isClass = typescript.isClassDeclaration(declaration);
    if (isClass)
        return listClassMethods(compiler, name, declaration);
    const isDefaultValue = typescript.isExportAssignment(declaration);
    if (isDefaultValue)
        return listValueFunctions(compiler, name, declaration.expression);
    const isVariable = typescript.isVariableDeclaration(declaration);
    if (isVariable)
        return declaration.initializer === undefined ? [] : listValueFunctions(compiler, name, declaration.initializer);
    return [];
}

// A re-export is not listed: the file that declares the function owns it.
function listOwnDeclarations(compiler: Compiler, exported: ts.Symbol, sourceFile: ts.SourceFile): ts.Declaration[] {
    const { typescript, checker } = compiler;
    const declaration = exported.declarations?.[0];
    if (declaration === undefined)
        return [];
    const isElsewhere = declaration.getSourceFile() !== sourceFile;
    if (isElsewhere)
        return [];
    const isSpecifier = typescript.isExportSpecifier(declaration);
    if (!isSpecifier)
        return [...exported.declarations!];
    const isReExport = declaration.parent.parent.moduleSpecifier !== undefined;
    if (isReExport)
        return [];
    const local = checker.getExportSpecifierLocalTargetSymbol(declaration);
    const declarations: ts.Declaration[] = [];
    for (const target of local?.declarations ?? []) {
        const isInThisFile = target.getSourceFile() === sourceFile;
        const isImported = typescript.isImportSpecifier(target);
        const isOwn = isInThisFile && !isImported;
        if (isOwn)
            declarations.push(target);
    }
    return declarations;
}

function listExportedFunctions(compiler: Compiler, sourceFile: ts.SourceFile): ExportedFunction[] {
    const moduleSymbol = compiler.checker.getSymbolAtLocation(sourceFile);
    if (moduleSymbol === undefined)
        return [];
    const functions: ExportedFunction[] = [];
    for (const exported of compiler.checker.getExportsOfModule(moduleSymbol)) {
        for (const declaration of listOwnDeclarations(compiler, exported, sourceFile))
            functions.push(...listDeclarationFunctions(compiler, exported.name, declaration));
    }
    return functions;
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
    const { typescript, program } = source;
    const sourceFile = program.getSourceFile(filePath);
    if (sourceFile === undefined)
        throw new Error(`The TypeScript program does not hold ${filePath}`);
    const compiler: Compiler = { typescript, checker: program.getTypeChecker() };
    const exportedNames: string[] = [];
    const untestable: UntestableFunction[] = [];
    for (const exported of listExportedFunctions(compiler, sourceFile)) {
        exportedNames.push(exported.functionName);
        const reason = findReason(compiler, exported);
        if (reason !== undefined)
            untestable.push({ functionName: exported.functionName, reason });
    }
    return { exportedNames, untestable, hasBlockedInitializer: containsBlockedInitializer(compiler, sourceFile) };
}
