// Tells where a name comes from, with the TypeScript checker.
import type ts from "typescript";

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

function isBaseWrapper(typescript: Compiler["typescript"], expression: ts.Expression): boolean {
    const isMember = typescript.isPropertyAccessExpression(expression) || typescript.isElementAccessExpression(expression);
    const isInvocation = typescript.isCallExpression(expression) || typescript.isNewExpression(expression);
    const isMarked = typescript.isNonNullExpression(expression) || typescript.isParenthesizedExpression(expression);
    const isTyped = typescript.isAsExpression(expression) || typescript.isAwaitExpression(expression);
    return isMember || isInvocation || isMarked || isTyped;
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
    const isWrapper = isBaseWrapper(typescript, expression);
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

export function findVariableDeclaration(compiler: Compiler, declaration: ts.Node): ts.VariableDeclaration | undefined {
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

function listCalleeDeclarations(compiler: Compiler, callee: ts.Expression): ts.Node[] {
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
    return declarations;
}

// True when the types of the language or a library declare what the callee runs.
export function isDeclaredByLibrary(compiler: Compiler, callee: ts.Expression): boolean {
    const declarations = listCalleeDeclarations(compiler, callee);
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
