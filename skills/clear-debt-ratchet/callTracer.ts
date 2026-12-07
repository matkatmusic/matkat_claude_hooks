// Walks every call and function reference from a node, and collects why it cannot start in a plain test.
import type ts from "typescript";
import {
    findModule, findParameter, findProgramReason, findText, getCalledName, getInnerValue, getRoot, getSymbol, isDeclaredByLibrary, isGlobalName,
    type Bindings, type Compiler,
} from "./callOrigins.ts";
import { BlockReason } from "./sourceFacts.ts";

// ponytail: no cache between exports; add one if a big repo makes writeFixWorkflow.ts slow.
export class CallTracer {
    public readonly reasons = new Set<BlockReason>();
    private readonly visited = new Set<string>();
    // The test supplies the parameters of these functions.
    private readonly suppliedFunctions = new Set<ts.Node>();
    private readonly argumentByParameter = new Map<ts.Symbol, ts.Expression>();
    private readonly followedParameters = new Set<ts.Symbol>();
    // A property initializer does not depend on the call that reaches it, so it is scanned one time.
    private readonly scannedProperties = new Set<ts.PropertyDeclaration>();
    // The names that are being followed to their value now.
    private readonly activeReferences = new Set<ts.Expression>();

    public constructor(private readonly compiler: Compiler, private readonly runsOnImport: boolean = false) {}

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
        const isCall = typescript.isCallExpression(node);
        const isConstruction = typescript.isNewExpression(node);
        const isInvocation = isCall || isConstruction;
        if (isInvocation)
            this.scanCall(node as ts.CallExpression, bindings);
        const isTagged = typescript.isTaggedTemplateExpression(node);
        if (isTagged)
            this.scanShell(node, bindings);
        const isMember = typescript.isPropertyAccessExpression(node);
        if (isMember)
            this.scanStdinName(node);
        const isName = typescript.isIdentifier(node);
        if (isName)
            this.scanReference(node);
        const scanChild = (child: ts.Node): void => this.scanNode(child, bindings);
        typescript.forEachChild(node, scanChild);
    }

    public scanFunction(declaration: ts.SignatureDeclaration, args: readonly ts.Expression[], callerBindings: Bindings): void {
        const body = (declaration as ts.FunctionDeclaration).body;
        if (body === undefined)
            return;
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
        const positions: number[] = [];
        for (const argument of args)
            positions.push(argument.pos);
        const key = `${declaration.getSourceFile().fileName}:${declaration.pos}:${JSON.stringify([values, positions])}`;
        const isVisited = this.visited.has(key);
        if (isVisited)
            return;
        this.visited.add(key);
        const outerArguments = new Map(this.argumentByParameter);
        this.storeArguments(declaration, args);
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

    private storeArguments(declaration: ts.SignatureDeclaration, args: readonly ts.Expression[]): void {
        for (let index = 0; index < declaration.parameters.length; index++) {
            const parameter = declaration.parameters[index];
            const argument = args[index] ?? parameter.initializer;
            const symbol = this.compiler.checker.getSymbolAtLocation(parameter.name);
            if (symbol === undefined)
                continue;
            if (argument === undefined)
                continue;
            // A parameter that is handed on to itself keeps its first argument.
            const isSelf = this.compiler.checker.getSymbolAtLocation(argument) === symbol;
            if (!isSelf)
                this.argumentByParameter.set(symbol, argument);
        }
    }

    private isSupplied(expression: ts.Expression, seen: Set<ts.Symbol> = new Set()): boolean {
        const root = getRoot(this.compiler, expression);
        const parameter = findParameter(this.compiler, root);
        if (parameter === undefined)
            return false;
        const isOwn = this.suppliedFunctions.has(parameter.parent);
        if (isOwn)
            return true;
        const symbol = this.compiler.checker.getSymbolAtLocation(root)!;
        const argument = this.argumentByParameter.get(symbol);
        if (argument === undefined)
            return false;
        const isSeen = seen.has(symbol);
        if (isSeen)
            return false;
        seen.add(symbol);
        return this.isSupplied(argument, seen);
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

    private scanCall(call: ts.CallExpression, bindings: Bindings): void {
        const { typescript } = this.compiler;
        const args: readonly ts.Expression[] = call.arguments ?? [];
        const isImportCall = call.expression.kind === typescript.SyntaxKind.ImportKeyword;
        if (isImportCall) {
            const isNamed = typescript.isStringLiteralLike(args[0]);
            if (!isNamed)
                this.reasons.add(BlockReason.Untraced);
            return;
        }
        const isSpawn = this.isSpawnCall(call.expression);
        if (isSpawn) {
            this.scanSpawn(call.expression, args, bindings);
            return;
        }
        const isNetwork = this.isNetworkCall(call.expression);
        if (isNetwork) {
            this.reasons.add(BlockReason.Blocked);
            return;
        }
        this.scanStdinRead(call.expression, args);
        this.scanCallee(call.expression, args, bindings);
    }

    private isSpawnCall(callee: ts.Expression): boolean {
        const calledName = getCalledName(this.compiler, callee);
        const root = getRoot(this.compiler, callee);
        const moduleName = findModule(this.compiler, root)?.replace(/^node:/, "");
        const isChildProcess = moduleName === "child_process";
        if (isChildProcess)
            return ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"].includes(calledName);
        const isBunGlobal = root.getText() === "Bun";
        const isBunModule = moduleName === "bun";
        const isBun = isBunGlobal || isBunModule;
        if (isBun)
            return ["spawn", "spawnSync"].includes(calledName);
        return false;
    }

    private scanSpawn(callee: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
        const isFork = getCalledName(this.compiler, callee) === "fork";
        const hasArguments = args.length > 0;
        const hasProgram = hasArguments && !isFork;
        const programText = hasProgram ? findText(this.compiler, args[0], bindings) : undefined;
        this.addProgramReason(findProgramReason(programText), bindings);
    }

    // A function that was handed tmux or claude and starts a computed program starts that program.
    private addProgramReason(reason: BlockReason | undefined, bindings: Bindings): void {
        if (reason === undefined)
            return;
        let isHandedBlockedProgram = false;
        for (const value of bindings.values()) {
            if (value === undefined)
                continue;
            const isBlockedProgram = findProgramReason(value) === BlockReason.Blocked;
            if (isBlockedProgram)
                isHandedBlockedProgram = true;
        }
        const isUnnamed = reason === BlockReason.UnnamedProgram;
        const isComputedFromBlocked = isUnnamed && isHandedBlockedProgram;
        this.reasons.add(isComputedFromBlocked ? BlockReason.Blocked : reason);
    }

    private scanShell(node: ts.TaggedTemplateExpression, bindings: Bindings): void {
        const isBunShell = node.tag.getText() === "Bun.$";
        const isDollar = getRoot(this.compiler, node.tag).getText() === "$";
        const isFromBun = findModule(this.compiler, node.tag) === "bun";
        const isImportedShell = isDollar && isFromBun;
        const isShell = isBunShell || isImportedShell;
        if (!isShell)
            return;
        const reason = findProgramReason(findText(this.compiler, node.template, bindings));
        if (reason !== undefined)
            this.reasons.add(reason);
    }

    private isNetworkCall(callee: ts.Expression): boolean {
        const text = callee.getText().replace(/\?\./g, ".");
        const isModFetch = text.endsWith(".http.fetch");
        const isModModel = text.endsWith(".model.complete");
        // The Bun types declare the Bun global as the "bun" module, so match its text first.
        const isBunServe = text === "Bun.serve";
        const isBunConnect = text === "Bun.connect";
        const isNamedNetworkCall = isModFetch || isModModel || isBunServe || isBunConnect;
        if (isNamedNetworkCall)
            return true;
        const root = getRoot(this.compiler, callee);
        const moduleName = findModule(this.compiler, root);
        const isBunModule = moduleName === "bun";
        if (isBunModule)
            return ["serve", "connect"].includes(getCalledName(this.compiler, callee));
        if (moduleName !== undefined) {
            const isNetworkModule = ["http", "https", "net", "tls", "dgram", "@typesafe-ai/sdk"].includes(moduleName.replace(/^node:/, ""));
            const isAnthropic = moduleName.startsWith("@anthropic-ai/");
            const isBlockedModule = isNetworkModule || isAnthropic;
            return isBlockedModule;
        }
        const isGlobal = isGlobalName(this.compiler, root);
        if (!isGlobal)
            return false;
        return ["fetch", "globalThis.fetch", "WebSocket"].includes(text);
    }

    private scanStdinRead(callee: ts.Expression, args: readonly ts.Expression[]): void {
        const isReader = ["readFileSync", "readSync", "createReadStream"].includes(getCalledName(this.compiler, callee));
        if (!isReader)
            return;
        const isStdin = ["0", `"/dev/stdin"`, `'/dev/stdin'`].includes(args[0]?.getText() ?? "");
        if (isStdin)
            this.reasons.add(BlockReason.Stdin);
    }

    private scanStdinName(node: ts.PropertyAccessExpression): void {
        const isStdin = ["process.stdin", "Bun.stdin"].includes(node.getText());
        if (isStdin)
            this.reasons.add(BlockReason.Stdin);
    }

    private scanCallee(callee: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
        const { typescript } = this.compiler;
        const root = getRoot(this.compiler, callee);
        const parameter = findParameter(this.compiler, root);
        if (parameter !== undefined)
            return this.scanParameterCall(callee, root, args, bindings);
        // A package or global call is already judged.
        const isImported = findModule(this.compiler, root) !== undefined;
        const isGlobal = isGlobalName(this.compiler, root);
        const isSuper = callee.kind === typescript.SyntaxKind.SuperKeyword;
        const isDone = isImported || isGlobal || isSuper;
        if (isDone)
            return;
        const isParenthesized = typescript.isParenthesizedExpression(callee);
        if (isParenthesized)
            return this.scanNode(callee.expression, bindings);
        const isFunctionExpression = typescript.isFunctionExpression(callee);
        const isArrow = typescript.isArrowFunction(callee);
        const isInline = isFunctionExpression || isArrow;
        if (isInline)
            return this.scanFunction(callee as ts.ArrowFunction, args, bindings);
        const isMember = typescript.isPropertyAccessExpression(callee);
        const nameNode = isMember ? callee.name : callee;
        const isIdentifier = typescript.isIdentifier(nameNode);
        const isPrivateName = typescript.isPrivateIdentifier(nameNode);
        const isName = isIdentifier || isPrivateName;
        const symbol = isName ? getSymbol(this.compiler, nameNode) : undefined;
        if (symbol === undefined) {
            this.reasons.add(BlockReason.Untraced);
            return;
        }
        this.scanSymbol(symbol, args, bindings);
    }

    // A call on a parameter of an inner function runs what the caller handed to it.
    private scanParameterCall(callee: ts.Expression, root: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
        const isFromTest = this.isSupplied(root);
        const isBuiltIn = isDeclaredByLibrary(this.compiler, callee);
        const isDone = isFromTest || isBuiltIn;
        if (isDone)
            return;
        const symbol = this.compiler.checker.getSymbolAtLocation(root)!;
        const argument = this.argumentByParameter.get(symbol);
        if (argument === undefined) {
            this.reasons.add(BlockReason.Untraced);
            return;
        }
        const isFollowed = this.followedParameters.has(symbol);
        if (isFollowed)
            return;
        this.followedParameters.add(symbol);
        if (callee === root)
            this.scanValue(argument, args, bindings);
        else
            this.scanArgumentMember(argument, callee, args, bindings);
        this.followedParameters.delete(symbol);
    }

    private scanArgumentMember(argument: ts.Expression, callee: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
        const isMember = this.compiler.typescript.isPropertyAccessExpression(callee);
        const memberName = isMember ? callee.name.text : "";
        const member = this.compiler.checker.getTypeAtLocation(argument).getProperty(memberName);
        if (member === undefined) {
            this.reasons.add(BlockReason.Untraced);
            return;
        }
        this.scanSymbol(member, args, bindings);
    }

    private scanSymbol(symbol: ts.Symbol, args: readonly ts.Expression[], bindings: Bindings): void {
        for (const declaration of symbol.declarations ?? []) {
            const isFromLibrary = declaration.getSourceFile().isDeclarationFile;
            if (!isFromLibrary)
                this.scanDeclaration(declaration, args, bindings);
        }
    }

    private scanDeclaration(declaration: ts.Declaration, args: readonly ts.Expression[], bindings: Bindings): void {
        const { typescript, checker } = this.compiler;
        const isFunction = typescript.isFunctionDeclaration(declaration);
        const isMethod = typescript.isMethodDeclaration(declaration);
        const isGetter = typescript.isGetAccessorDeclaration(declaration);
        const isRunnable = isFunction || isMethod || isGetter;
        if (isRunnable)
            return this.scanFunction(declaration as ts.FunctionDeclaration, args, bindings);
        const isClass = typescript.isClassDeclaration(declaration);
        if (isClass)
            return this.scanClass(declaration, args, bindings);
        const isShorthand = typescript.isShorthandPropertyAssignment(declaration);
        if (isShorthand) {
            const value = checker.getShorthandAssignmentValueSymbol(declaration);
            if (value !== undefined)
                return this.scanSymbol(value, args, bindings);
        }
        const isVariable = typescript.isVariableDeclaration(declaration);
        const isAssignment = typescript.isPropertyAssignment(declaration);
        const isProperty = typescript.isPropertyDeclaration(declaration);
        const holdsValue = isVariable || isAssignment || isProperty;
        const initializer = holdsValue ? (declaration as ts.VariableDeclaration).initializer : undefined;
        if (initializer === undefined) {
            this.reasons.add(BlockReason.Untraced);
            return;
        }
        this.scanValue(initializer, args, bindings);
    }

    // A name that leads back to itself, as in two values that name each other, has no value to follow.
    private scanReferenceUnlessActive(reference: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
        const isActive = this.activeReferences.has(reference);
        if (isActive)
            return;
        this.activeReferences.add(reference);
        this.scanCallee(reference, args, bindings);
        this.activeReferences.delete(reference);
    }

    private scanValue(initializer: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
        const { typescript } = this.compiler;
        const value = getInnerValue(this.compiler, initializer);
        const isArrow = typescript.isArrowFunction(value);
        const isFunctionExpression = typescript.isFunctionExpression(value);
        const isInline = isArrow || isFunctionExpression;
        if (isInline)
            return this.scanFunction(value as ts.ArrowFunction, args, bindings);
        const isClass = typescript.isClassExpression(value);
        if (isClass)
            return this.scanClass(value, args, bindings);
        const isIdentifier = typescript.isIdentifier(value);
        const isMember = typescript.isPropertyAccessExpression(value);
        const isReference = isIdentifier || isMember;
        // if (isReference)
        //     return this.scanCallee(value, args, bindings);
        if (isReference)
            return this.scanReferenceUnlessActive(value, args, bindings);
        this.reasons.add(BlockReason.Untraced);
    }

    // A function that is used as a value, such as a named callback, counts as a call of it.
    private scanReference(name: ts.Identifier): void {
        const { typescript, checker } = this.compiler;
        const parent = name.parent;
        const isShorthand = typescript.isShorthandPropertyAssignment(parent);
        const isAccess = typescript.isPropertyAccessExpression(parent);
        const isNameOfParent = (parent as ts.NamedDeclaration).name === name;
        const isMemberName = isAccess && isNameOfParent;
        const isDeclarationName = !isShorthand && !isAccess && isNameOfParent;
        if (isDeclarationName)
            return;
        const used: ts.Node = isMemberName ? parent : name;
        const call = used.parent;
        const isCall = typescript.isCallExpression(call);
        const isConstruction = typescript.isNewExpression(call);
        const isInvocation = isCall || isConstruction;
        const isInCalleePlace = (call as ts.CallExpression).expression === used;
        const isCallee = isInvocation && isInCalleePlace;
        if (isCallee)
            return;
        // On import, only a function that is handed to a call can run.
        const isIdleValue = this.runsOnImport && !isCall;
        if (isIdleValue)
            return;
        const symbol = isShorthand ? checker.getShorthandAssignmentValueSymbol(parent) : getSymbol(this.compiler, name);
        for (const declaration of symbol?.declarations ?? [])
            this.scanUsedFunction(declaration);
    }

    private scanUsedFunction(declaration: ts.Declaration): void {
        const { typescript } = this.compiler;
        const isFromLibrary = declaration.getSourceFile().isDeclarationFile;
        if (isFromLibrary)
            return;
        const isFunction = typescript.isFunctionDeclaration(declaration);
        const isMethod = typescript.isMethodDeclaration(declaration);
        const isRunnable = isFunction || isMethod;
        if (isRunnable)
            return this.scanFunction(declaration as ts.FunctionDeclaration, [], new Map());
        const isVariable = typescript.isVariableDeclaration(declaration);
        const isAssignment = typescript.isPropertyAssignment(declaration);
        const holdsValue = isVariable || isAssignment;
        const declared = holdsValue ? (declaration as ts.VariableDeclaration).initializer : undefined;
        if (declared === undefined)
            return;
        const initializer = getInnerValue(this.compiler, declared);
        const isArrow = typescript.isArrowFunction(initializer);
        const isFunctionExpression = typescript.isFunctionExpression(initializer);
        const isInline = isArrow || isFunctionExpression;
        if (isInline)
            this.scanFunction(initializer as ts.ArrowFunction, [], new Map());
    }
}
