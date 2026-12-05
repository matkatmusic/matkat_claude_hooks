// Tells where a name comes from and which text an expression holds, with the TypeScript checker.
import { basename } from "node:path";
import type ts from "typescript";
import { BlockReason } from "./sourceFacts.ts";

export type Bindings = Map<ts.Symbol, string | undefined>;

export interface Compiler {
    typescript: typeof ts;
    checker: ts.TypeChecker;
}

export function getSymbol(compiler: Compiler, node: ts.Node): ts.Symbol | undefined {
    const symbol = compiler.checker.getSymbolAtLocation(node);
    if (symbol === undefined)
        return undefined;
    const isAlias = (symbol.flags & compiler.typescript.SymbolFlags.Alias) !== 0;
    if (isAlias)
        return compiler.checker.getAliasedSymbol(symbol);
    return symbol;
}

// The expression that a member, call or wrapper expression is built on.
function getBaseExpression(compiler: Compiler, expression: ts.Expression): ts.Expression | undefined {
    const { typescript } = compiler;
    const isBinary = typescript.isBinaryExpression(expression);
    if (isBinary) {
        // `(value ?? "")` comes from where `value` comes from.
        const operator = expression.operatorToken.kind;
        const isNullFallback = operator === typescript.SyntaxKind.QuestionQuestionToken;
        const isEmptyFallback = operator === typescript.SyntaxKind.BarBarToken;
        const isFallback = isNullFallback || isEmptyFallback;
        return isFallback ? expression.left : undefined;
    }
    const isMember = typescript.isPropertyAccessExpression(expression) || typescript.isElementAccessExpression(expression);
    const isInvocation = typescript.isCallExpression(expression) || typescript.isNewExpression(expression);
    const isMarked = typescript.isNonNullExpression(expression) || typescript.isParenthesizedExpression(expression);
    const isTyped = typescript.isAsExpression(expression) || typescript.isAwaitExpression(expression);
    const isWrapper = isMember || isInvocation || isMarked || isTyped;
    return isWrapper ? (expression as ts.PropertyAccessExpression).expression : undefined;
}

export function getRoot(compiler: Compiler, expression: ts.Expression): ts.Expression {
    let root: ts.Expression = expression;
    while (true) {
        const base = getBaseExpression(compiler, root);
        if (base === undefined)
            return root;
        root = base;
    }
}

// The value inside `(value)`, `value as Type`, `value!` and `value satisfies Type`.
export function getInnerValue(compiler: Compiler, value: ts.Expression): ts.Expression {
    const { typescript } = compiler;
    const isMarked = typescript.isNonNullExpression(value) || typescript.isParenthesizedExpression(value);
    const isTyped = typescript.isAsExpression(value) || typescript.isSatisfiesExpression(value);
    const isWrapper = isMarked || isTyped;
    if (isWrapper)
        return getInnerValue(compiler, value.expression);
    return value;
}

function getDeclaredSpecifier(compiler: Compiler, declaration: ts.Node): ts.Expression | undefined {
    const { typescript } = compiler;
    const isImportSpecifier = typescript.isImportSpecifier(declaration);
    if (isImportSpecifier)
        return declaration.parent.parent.parent.moduleSpecifier;
    const isNamespaceImport = typescript.isNamespaceImport(declaration);
    if (isNamespaceImport)
        return declaration.parent.parent.moduleSpecifier;
    const isImportClause = typescript.isImportClause(declaration);
    if (isImportClause)
        return declaration.parent.moduleSpecifier;
    const isExportSpecifier = typescript.isExportSpecifier(declaration);
    if (isExportSpecifier)
        return declaration.parent.parent.moduleSpecifier;
    return undefined;
}

function isLocalFileName(moduleName: string): boolean {
    const isRelative = moduleName.startsWith(".");
    const isRooted = moduleName.startsWith("/");
    const isLocalFile = isRelative || isRooted;
    return isLocalFile;
}

// The module of `require("x")`, `import("x")`, or of the factory call that made the value.
function findModuleOfValue(compiler: Compiler, value: ts.Expression): string | undefined {
    const { typescript } = compiler;
    const unwrapped = typescript.isAwaitExpression(value) ? value.expression : value;
    const isCall = typescript.isCallExpression(unwrapped);
    const isConstruction = typescript.isNewExpression(unwrapped);
    const isInvocation = isCall || isConstruction;
    if (!isInvocation)
        return undefined;
    const call = unwrapped as ts.CallExpression;
    const isImportCall = call.expression.kind === typescript.SyntaxKind.ImportKeyword;
    const isRequireCall = call.expression.getText() === "require";
    const isModuleLoad = isImportCall || isRequireCall;
    if (isModuleLoad) {
        const specifier = call.arguments[0];
        const isLiteral = typescript.isStringLiteralLike(specifier);
        if (!isLiteral)
            return undefined;
        const isLocalFile = isLocalFileName(specifier.text);
        return isLocalFile ? undefined : specifier.text;
    }
    return findModule(compiler, getRoot(compiler, call.expression));
}

function findVariableDeclaration(compiler: Compiler, declaration: ts.Node): ts.VariableDeclaration | undefined {
    let node: ts.Node = declaration;
    while (true) {
        const isBinding = compiler.typescript.isBindingElement(node);
        if (!isBinding)
            break;
        node = node.parent.parent;
    }
    const isVariable = compiler.typescript.isVariableDeclaration(node);
    return isVariable ? node as ts.VariableDeclaration : undefined;
}

function findModuleOfSymbol(compiler: Compiler, symbol: ts.Symbol): string | undefined {
    const declaration = symbol.declarations?.[0];
    if (declaration === undefined)
        return undefined;
    const specifier = getDeclaredSpecifier(compiler, declaration);
    if (specifier !== undefined) {
        const moduleName = (specifier as ts.StringLiteral).text;
        const isLocalFile = isLocalFileName(moduleName);
        if (!isLocalFile)
            return moduleName;
    }
    const isAlias = (symbol.flags & compiler.typescript.SymbolFlags.Alias) !== 0;
    if (isAlias) {
        const next = compiler.checker.getImmediateAliasedSymbol(symbol);
        return next === undefined ? undefined : findModuleOfSymbol(compiler, next);
    }
    const initializer = findVariableDeclaration(compiler, declaration)?.initializer;
    return initializer === undefined ? undefined : findModuleOfValue(compiler, initializer);
}

// The package or node module that a root name comes from; undefined for a local or global name.
export function findModule(compiler: Compiler, root: ts.Expression): string | undefined {
    const symbol = compiler.checker.getSymbolAtLocation(root);
    return symbol === undefined ? undefined : findModuleOfSymbol(compiler, symbol);
}

function isEveryFromLibrary(declarations: readonly ts.Node[]): boolean {
    let isLibrary = true;
    for (const declaration of declarations) {
        const isFromLibrary = declaration.getSourceFile().isDeclarationFile;
        if (!isFromLibrary)
            isLibrary = false;
    }
    return isLibrary;
}

export function isGlobalName(compiler: Compiler, root: ts.Expression): boolean {
    const isIdentifier = compiler.typescript.isIdentifier(root);
    if (!isIdentifier)
        return false;
    const declarations = compiler.checker.getSymbolAtLocation(root)?.declarations ?? [];
    return isEveryFromLibrary(declarations);
}

export function findParameter(compiler: Compiler, root: ts.Expression): ts.ParameterDeclaration | undefined {
    let node: ts.Node | undefined = compiler.checker.getSymbolAtLocation(root)?.declarations?.[0];
    if (node === undefined)
        return undefined;
    while (true) {
        const isBinding = compiler.typescript.isBindingElement(node);
        if (!isBinding)
            break;
        node = node.parent.parent;
    }
    const isParameter = compiler.typescript.isParameter(node);
    return isParameter ? node as ts.ParameterDeclaration : undefined;
}

// True when the types of the language or a library declare what the callee runs.
export function isDeclaredByLibrary(compiler: Compiler, callee: ts.Expression): boolean {
    const { typescript, checker } = compiler;
    const declarations: ts.Node[] = [];
    const isMember = typescript.isPropertyAccessExpression(callee);
    if (isMember)
        declarations.push(...checker.getSymbolAtLocation(callee.name)?.declarations ?? []);
    else {
        for (const signature of checker.getTypeAtLocation(callee).getCallSignatures()) {
            if (signature.declaration !== undefined)
                declarations.push(signature.declaration);
        }
    }
    const hasDeclarations = declarations.length > 0;
    const isFromLibrary = isEveryFromLibrary(declarations);
    const isLibrary = hasDeclarations && isFromLibrary;
    return isLibrary;
}

// The name that the call uses: `spawn` also for `import { spawn as run }`.
export function getCalledName(compiler: Compiler, callee: ts.Expression): string {
    const { typescript } = compiler;
    const isMember = typescript.isPropertyAccessExpression(callee);
    if (isMember)
        return callee.name.text;
    const declaration = compiler.checker.getSymbolAtLocation(callee)?.declarations?.[0];
    if (declaration !== undefined) {
        const isNamedImport = typescript.isImportSpecifier(declaration);
        if (isNamedImport)
            return (declaration.propertyName ?? declaration.name).getText();
    }
    return callee.getText();
}

// `const [program] = argv` holds the first element of argv.
function findFirstElementText(compiler: Compiler, element: ts.BindingElement, bindings: Bindings): string | undefined {
    const isArrayPattern = compiler.typescript.isArrayBindingPattern(element.parent);
    const isAtStart = element.parent.elements[0] === element;
    const isFirstElement = isArrayPattern && isAtStart;
    const source = isFirstElement ? findVariableDeclaration(compiler, element)?.initializer : undefined;
    return source === undefined ? undefined : findText(compiler, source, bindings);
}

function findNameText(compiler: Compiler, name: ts.Node, bindings: Bindings): string | undefined {
    const { typescript } = compiler;
    const symbol = getSymbol(compiler, name);
    if (symbol === undefined)
        return undefined;
    const isBound = bindings.has(symbol);
    if (isBound)
        return bindings.get(symbol);
    const declaration = symbol.valueDeclaration;
    if (declaration === undefined)
        return undefined;
    const isBindingElement = typescript.isBindingElement(declaration);
    if (isBindingElement)
        return findFirstElementText(compiler, declaration, bindings);
    const isVariable = typescript.isVariableDeclaration(declaration);
    const isEnumMember = typescript.isEnumMember(declaration);
    const holdsValue = isVariable || isEnumMember;
    if (!holdsValue)
        return undefined;
    // A `let` or `var` can change after its first value.
    const isConstantVariable = (typescript.getCombinedNodeFlags(declaration) & typescript.NodeFlags.Const) !== 0;
    const isChangeable = isVariable && !isConstantVariable;
    if (isChangeable)
        return undefined;
    const initializer = (declaration as ts.VariableDeclaration).initializer;
    return initializer === undefined ? undefined : findText(compiler, initializer, bindings);
}

function findObjectCommand(compiler: Compiler, object: ts.ObjectLiteralExpression, bindings: Bindings): string | undefined {
    for (const property of object.properties) {
        const isCommand = property.name?.getText() === "cmd";
        if (!isCommand)
            continue;
        const isAssignment = compiler.typescript.isPropertyAssignment(property);
        if (isAssignment)
            return findText(compiler, property.initializer, bindings);
        return findNameText(compiler, property.name!, bindings);
    }
    return undefined;
}

// The last part of `join(…, "eslint")` names the program.
function findJoinedText(compiler: Compiler, call: ts.CallExpression, bindings: Bindings): string | undefined {
    const joinName = getCalledName(compiler, call.expression);
    const isJoin = joinName === "join";
    const isResolve = joinName === "resolve";
    const isPathJoin = isJoin || isResolve;
    const lastPart = isPathJoin ? call.arguments.at(-1) : undefined;
    return lastPart === undefined ? undefined : findText(compiler, lastPart, bindings);
}

// The text of an expression when the source fixes it: the first element of an array or of a command.
export function findText(compiler: Compiler, expression: ts.Expression, bindings: Bindings): string | undefined {
    const { typescript } = compiler;
    const value = getInnerValue(compiler, expression);
    const isLiteral = typescript.isStringLiteralLike(value);
    if (isLiteral)
        return value.text;
    const isTemplate = typescript.isTemplateExpression(value);
    if (isTemplate) {
        const hasWholeWord = value.head.text.includes(" ");
        return hasWholeWord ? value.head.text : undefined;
    }
    const isArray = typescript.isArrayLiteralExpression(value);
    if (isArray)
        return value.elements.length === 0 ? undefined : findText(compiler, value.elements[0], bindings);
    const isObject = typescript.isObjectLiteralExpression(value);
    if (isObject)
        return findObjectCommand(compiler, value, bindings);
    const isElement = typescript.isElementAccessExpression(value);
    if (isElement) {
        const isFirstElement = value.argumentExpression.getText() === "0";
        return isFirstElement ? findText(compiler, value.expression, bindings) : undefined;
    }
    const isExecPath = value.getText() === "process.execPath";
    if (isExecPath)
        return "node";
    const isCall = typescript.isCallExpression(value);
    if (isCall)
        return findJoinedText(compiler, value, bindings);
    return findNameText(compiler, value, bindings);
}

export function findProgramReason(programText: string | undefined): BlockReason | undefined {
    const word = programText?.trim().split(/\s+/)[0] ?? "";
    const programName = basename(word);
    const isUnnamed = ["", "sh", "bash", "zsh", "env"].includes(programName);
    if (isUnnamed)
        return BlockReason.UnnamedProgram;
    const isBlocked = ["tmux", "claude"].includes(programName);
    if (isBlocked)
        return BlockReason.Blocked;
    return undefined;
}
