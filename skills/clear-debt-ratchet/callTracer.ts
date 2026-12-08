// Walks every call and function reference from a node, and collects why it cannot start in a plain test.
import type ts from "typescript";
import { scanCall, scanShell, scanStdinName } from "./blockedCalls.ts";
import type { Bindings, Compiler } from "./callOrigins.ts";
import { findText } from "./textOrigins.ts";
import { scanReference } from "./tracedReferences.ts";
import { storeArguments } from "./tracedValues.ts";
import type { BlockReason } from "./sourceFacts.ts";

function buildVisitKey(declaration: ts.SignatureDeclaration, args: readonly ts.Expression[], values: (string | undefined)[]): string {
    const positions: number[] = [];
    for (const argument of args)
        positions.push(argument.pos);
    return `${declaration.getSourceFile().fileName}:${declaration.pos}:${JSON.stringify([values, positions])}`;
}

// ponytail: no cache between exports; add one if a big repo makes writeFixWorkflow.ts slow.
export class CallTracer {
    public readonly reasons = new Set<BlockReason>();
    private readonly visited = new Set<string>();
    // The test supplies the parameters of these functions.
    public readonly suppliedFunctions = new Set<ts.Node>();
    public readonly argumentByParameter = new Map<ts.Symbol, ts.Expression>();
    public readonly followedParameters = new Set<ts.Symbol>();
    // A property initializer does not depend on the call that reaches it, so it is scanned one time.
    private readonly scannedProperties = new Set<ts.PropertyDeclaration>();
    // The names that are being followed to their value now.
    public readonly activeReferences = new Set<ts.Expression>();

    public constructor(public readonly compiler: Compiler, public readonly runsOnImport: boolean = false) {}

    public scanExport(node: ts.Node): void {
        const isClass = this.compiler.typescript.isClassLike(node);
        if (isClass) {
            // Each exported method gets its own call of scanExport.
            for (const member of node.members) {
                const isConstructor = this.compiler.typescript.isConstructorDeclaration(member);
                if (isConstructor)
                    this.suppliedFunctions.add(member);
            }
            this.scanClass(node, [], new Map());
            return;
        }
        this.suppliedFunctions.add(node);
        this.scanFunction(node as ts.SignatureDeclaration, [], new Map());
    }

    public scanNode(node: ts.Node, bindings: Bindings): void {
        const { typescript } = this.compiler;
        const isFunction = typescript.isFunctionLike(node);
        const isDeferred = this.runsOnImport && isFunction;
        if (isDeferred)
            return;
        this.scanCalls(node, bindings);
        this.scanNames(node);
        const scanChild = (child: ts.Node): void => this.scanNode(child, bindings);
        typescript.forEachChild(node, scanChild);
    }

    private scanCalls(node: ts.Node, bindings: Bindings): void {
        const { typescript } = this.compiler;
        const isCall = typescript.isCallExpression(node);
        const isConstruction = typescript.isNewExpression(node);
        const isInvocation = isCall || isConstruction;
        if (isInvocation)
            scanCall(this, node as ts.CallExpression, bindings);
        const isTagged = typescript.isTaggedTemplateExpression(node);
        if (isTagged)
            scanShell(this, node, bindings);
    }

    private scanNames(node: ts.Node): void {
        const { typescript } = this.compiler;
        const isMember = typescript.isPropertyAccessExpression(node);
        if (isMember)
            scanStdinName(this, node);
        const isName = typescript.isIdentifier(node);
        if (isName)
            scanReference(this, node);
    }

    public scanFunction(declaration: ts.SignatureDeclaration, args: readonly ts.Expression[], callerBindings: Bindings): void {
        const body = (declaration as ts.FunctionDeclaration).body;
        if (body === undefined)
            return;
        const { bindings, values } = this.buildParameterBindings(declaration, args, callerBindings);
        const key = buildVisitKey(declaration, args, values);
        const isVisited = this.visited.has(key);
        if (isVisited)
            return;
        this.visited.add(key);
        this.scanBodyWithArguments(declaration, args, body, bindings);
    }

    private buildParameterBindings(declaration: ts.SignatureDeclaration, args: readonly ts.Expression[], callerBindings: Bindings): { bindings: Bindings; values: (string | undefined)[] } {
        const bindings: Bindings = new Map();
        const values: (string | undefined)[] = [];
        for (let index = 0; index < declaration.parameters.length; index++) {
            const parameter = declaration.parameters[index];
            const argument = args[index] ?? parameter.initializer;
            const value = argument === undefined ? undefined : findText(this.compiler, argument, callerBindings);
            const symbol = this.compiler.checker.getSymbolAtLocation(parameter.name);
            if (symbol !== undefined)
                bindings.set(symbol, value);
            values.push(value);
        }
        return { bindings, values };
    }

    private scanBodyWithArguments(declaration: ts.SignatureDeclaration, args: readonly ts.Expression[], body: ts.Node, bindings: Bindings): void {
        const outerArguments = new Map(this.argumentByParameter);
        storeArguments(this, declaration, args);
        // The body itself runs now, so scan its children even for a run on import.
        this.scanNode(body, bindings);
        this.argumentByParameter.clear();
        for (const [symbol, argument] of outerArguments)
            this.argumentByParameter.set(symbol, argument);
    }

    public scanClass(declaration: ts.ClassLikeDeclaration, args: readonly ts.Expression[], bindings: Bindings): void {
        const { typescript } = this.compiler;
        for (const member of declaration.members) {
            const isConstructor = typescript.isConstructorDeclaration(member);
            if (isConstructor)
                this.scanFunction(member, args, bindings);
            const isProperty = typescript.isPropertyDeclaration(member);
            if (isProperty)
                this.scanProperty(member);
        }
    }

    private scanProperty(member: ts.PropertyDeclaration): void {
        if (member.initializer === undefined)
            return;
        const isScanned = this.scannedProperties.has(member);
        if (isScanned)
            return;
        this.scannedProperties.add(member);
        const isFunction = this.compiler.typescript.isFunctionLike(member.initializer);
        if (!isFunction)
            this.scanNode(member.initializer, new Map());
    }
}
