// test-helpers
// Builds the source texts and repos of the split program tests.
import { spawnSync } from "node:child_process";
import ts from "typescript";
import { createRepo } from "./renameDebtTestHelper.ts";

// A function of lineCount lines: the signature, the body lines and the closing brace.
export function formatFunction(name: string, lineCount: number): string {
    const lines = [`export function ${name}(): number {`];
    for (let i = 0; i < lineCount - 3; i++)
        lines.push(`    // line ${i}`);
    lines.push("    return 1;", "}");
    return lines.join("\n");
}

export function formatFunctions(count: number, lineCount: number): string {
    const texts: string[] = [];
    for (let i = 1; i <= count; i++)
        texts.push(formatFunction(`getValue${i}`, lineCount));
    return `${texts.join("\n\n")}\n`;
}

export function createSource(text: string): ts.SourceFile {
    return ts.createSourceFile("/repo/a.ts", text, ts.ScriptTarget.Latest, true);
}

// The type check and the baseline read only tracked files, so every file is added.
export function createSplitRepo(files: Record<string, string>): string {
    const compilerOptions = { noEmit: true, allowImportingTsExtensions: true, module: "esnext", moduleResolution: "bundler", target: "esnext", strict: true, types: [] };
    const repo = createRepo({ "tsconfig.json": JSON.stringify({ compilerOptions }), ...files });
    spawnSync("git", ["add", "-A"], { cwd: repo });
    return repo;
}
