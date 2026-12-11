// test-helpers
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename } from "node:path";
import { spawnSync } from "node:child_process";

class StateDirectory {
    private static instance: StateDirectory | undefined;
    public readonly path: string;

    private constructor() {
        this.path = mkdtempSync(`${tmpdir()}/typecheck-on-stop-state-`);
    }

    public static getInstance(): StateDirectory {
        if (!StateDirectory.instance)
            StateDirectory.instance = new StateDirectory();
        return StateDirectory.instance;
    }
}

export function getStateDir(): string {
    return StateDirectory.getInstance().path;
}

export function removeStateDir(): void {
    rmSync(getStateDir(), { recursive: true, force: true });
}

export function getBlockCountPath(transcriptPath: string): string {
    return `${getStateDir()}/typecheck-blocks-${basename(transcriptPath, ".jsonl")}.json`;
}

export function writeTranscript(dir: string, filePath: string): string {
    // A unique transcript name per test folder gives each test its own block count file.
    const path = `${dir}/${basename(dir)}.jsonl`;
    const lines = [
        JSON.stringify({ type: "user", message: { content: "add a helper" } }),
        JSON.stringify({
            type: "assistant",
            message: {
                content: [{ type: "tool_use", name: "Edit", input: { file_path: filePath } }],
            },
        }),
    ];
    writeFileSync(path, `${lines.join("\n")}\n`);
    return path;
}

export function executeHook(input: { transcript_path: string; [key: string]: unknown }, maxErrorLines: string = "20", extraEnv: Record<string, string> = {}, keepsBlockCount: boolean = false): string {
    const run = spawnSync("bun", [`${import.meta.dirname}/typecheckOnStop.ts`], {
        input: JSON.stringify({ settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: getStateDir(), CLAUDE_HOOKS_TYPECHECK_MAX_ERROR_LINES: maxErrorLines }, ...input }),
        encoding: "utf8",
        env: { ...process.env, ...extraEnv },
    });
    assert.equal(run.status, 0, run.stderr);
    if (!keepsBlockCount)
        rmSync(getBlockCountPath(input.transcript_path), { force: true });
    return run.stdout.trim();
}

// npx finds this tsc first, so the shell needs no global TypeScript.
export function addNodeModulesLink(cwd: string): void {
    symlinkSync(`${import.meta.dirname}/../node_modules`, `${cwd}/node_modules`);
}

export function setUpProjectFiles(editedFileName: string, sources: Record<string, string>): { cwd: string; transcript_path: string } {
    const cwd = mkdtempSync(`${tmpdir()}/typecheck-on-stop-`);
    addNodeModulesLink(cwd);
    const compilerOptions = { strict: true, noEmit: true, jsx: "preserve" };
    writeFileSync(`${cwd}/tsconfig.json`, JSON.stringify({ compilerOptions, include: ["*.ts", "*.tsx"] }));
    const fileNames = Object.keys(sources);
    for (let i = 0; i < fileNames.length; i++)
        writeFileSync(`${cwd}/${fileNames[i]}`, sources[fileNames[i]]);
    const transcript_path = writeTranscript(cwd, `${cwd}/${editedFileName}`);
    return { cwd, transcript_path };
}

export function setUpProject(fileName: string, source: string): { cwd: string; transcript_path: string } {
    return setUpProjectFiles(fileName, { [fileName]: source });
}
