// Judges one call: does it start a program, use the network or read stdin.
import type ts from "typescript";
import { getCalledName, getRoot, isGlobalName, type Bindings } from "./callOrigins.ts";
import type { CallTracer } from "./callTracer.ts";
import { findModule } from "./moduleOrigins.ts";
import { findProgramReason, findText } from "./textOrigins.ts";
import { scanCallee } from "./tracedCallees.ts";
import { BlockReason } from "./sourceFacts.ts";

export function scanCall(tracer: CallTracer, call: ts.CallExpression, bindings: Bindings): void {
    const { typescript } = tracer.compiler;
    const args: readonly ts.Expression[] = call.arguments ?? [];
    const isImportCall = call.expression.kind === typescript.SyntaxKind.ImportKeyword;
    if (isImportCall) {
        scanImportCall(tracer, args);
        return;
    }
    scanOrdinaryCall(tracer, call.expression, args, bindings);
}

function scanImportCall(tracer: CallTracer, args: readonly ts.Expression[]): void {
    const { typescript } = tracer.compiler;
    const isNamed = typescript.isStringLiteralLike(args[0]);
    if (!isNamed)
        tracer.reasons.add(BlockReason.Untraced);
}

function scanOrdinaryCall(tracer: CallTracer, callee: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const isSpawn = isSpawnCall(tracer, callee);
    if (isSpawn) {
        scanSpawn(tracer, callee, args, bindings);
        return;
    }
    const isNetwork = isNetworkCall(tracer, callee);
    if (isNetwork) {
        tracer.reasons.add(BlockReason.Blocked);
        return;
    }
    scanStdinRead(tracer, callee, args);
    scanCallee(tracer, callee, args, bindings);
}

function isSpawnCall(tracer: CallTracer, callee: ts.Expression): boolean {
    const calledName = getCalledName(tracer.compiler, callee);
    const root = getRoot(tracer.compiler, callee);
    const moduleName = findModule(tracer.compiler, root)?.replace(/^node:/, "");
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

function scanSpawn(tracer: CallTracer, callee: ts.Expression, args: readonly ts.Expression[], bindings: Bindings): void {
    const isFork = getCalledName(tracer.compiler, callee) === "fork";
    const hasArguments = args.length > 0;
    const hasProgram = hasArguments && !isFork;
    const programText = hasProgram ? findText(tracer.compiler, args[0], bindings) : undefined;
    addProgramReason(tracer, findProgramReason(programText), bindings);
}

// A function that was handed tmux or claude and starts a computed program starts that program.
function addProgramReason(tracer: CallTracer, reason: BlockReason | undefined, bindings: Bindings): void {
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
    tracer.reasons.add(isComputedFromBlocked ? BlockReason.Blocked : reason);
}

export function scanShell(tracer: CallTracer, node: ts.TaggedTemplateExpression, bindings: Bindings): void {
    const isBunShell = node.tag.getText() === "Bun.$";
    const isDollar = getRoot(tracer.compiler, node.tag).getText() === "$";
    const isFromBun = findModule(tracer.compiler, node.tag) === "bun";
    const isImportedShell = isDollar && isFromBun;
    const isShell = isBunShell || isImportedShell;
    if (!isShell)
        return;
    const reason = findProgramReason(findText(tracer.compiler, node.template, bindings));
    if (reason !== undefined)
        tracer.reasons.add(reason);
}

function isNamedNetworkText(text: string): boolean {
    const isModFetch = text.endsWith(".http.fetch");
    const isModModel = text.endsWith(".model.complete");
    // The Bun types declare the Bun global as the "bun" module, so match its text first.
    const isBunServe = text === "Bun.serve";
    const isBunConnect = text === "Bun.connect";
    return isModFetch || isModModel || isBunServe || isBunConnect;
}

function isNetworkModuleName(moduleName: string): boolean {
    const isNetworkModule = ["http", "https", "net", "tls", "dgram", "@typesafe-ai/sdk"].includes(moduleName.replace(/^node:/, ""));
    const isAnthropic = moduleName.startsWith("@anthropic-ai/");
    return isNetworkModule || isAnthropic;
}

function isNetworkModuleCall(tracer: CallTracer, callee: ts.Expression, moduleName: string): boolean {
    const isBunModule = moduleName === "bun";
    if (isBunModule)
        return ["serve", "connect"].includes(getCalledName(tracer.compiler, callee));
    return isNetworkModuleName(moduleName);
}

function isNetworkCall(tracer: CallTracer, callee: ts.Expression): boolean {
    const text = callee.getText().replace(/\?\./g, ".");
    const isNamedNetworkCall = isNamedNetworkText(text);
    if (isNamedNetworkCall)
        return true;
    const root = getRoot(tracer.compiler, callee);
    const moduleName = findModule(tracer.compiler, root);
    if (moduleName !== undefined)
        return isNetworkModuleCall(tracer, callee, moduleName);
    const isGlobal = isGlobalName(tracer.compiler, root);
    if (!isGlobal)
        return false;
    return ["fetch", "globalThis.fetch", "WebSocket"].includes(text);
}

function scanStdinRead(tracer: CallTracer, callee: ts.Expression, args: readonly ts.Expression[]): void {
    const isReader = ["readFileSync", "readSync", "createReadStream"].includes(getCalledName(tracer.compiler, callee));
    if (!isReader)
        return;
    const isStdin = ["0", `"/dev/stdin"`, `'/dev/stdin'`].includes(args[0]?.getText() ?? "");
    if (isStdin)
        tracer.reasons.add(BlockReason.Stdin);
}

export function scanStdinName(tracer: CallTracer, node: ts.PropertyAccessExpression): void {
    const isStdin = ["process.stdin", "Bun.stdin"].includes(node.getText());
    if (isStdin)
        tracer.reasons.add(BlockReason.Stdin);
}
