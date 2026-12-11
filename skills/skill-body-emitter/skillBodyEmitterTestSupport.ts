// test-helpers
// The fixtures that the emitter tests share.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateInstructionsFile } from "./instructionsFile.ts";

export function getEmitterPath(): string {
    return join(import.meta.dirname, "skillBodyEmitter.ts");
}

// Only the full body holds the block examples, so this text tells a full body from a stop body.
export function getFullBodyMark(): string {
    return "<<'HEREDOC'";
}

export function getSessionId(): string {
    return "abcdef12-3456-7890-abcd-ef1234567890";
}

export function getComputingSkill(): string {
    return "---\nname: demo\n---\nThe date is !`date`.\n";
}

export function getPlainSkill(): string {
    return "---\nname: demo\nallowed-tools: Bash(bun \"${CLAUDE_SKILL_DIR}/x.ts\" *)\n---\nprint out \"hello <username>\".\n";
}

export function createFolder(): string {
    return realpathSync(mkdtempSync(join(tmpdir(), "emitter body ")));
}

export function createRepo(): string {
    const repo = createFolder();
    const result = spawnSync("git", ["-C", repo, "init", "-q"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return repo;
}

export function createSkill(parent: string, skillText: string, name = "demo skill"): string {
    const skillFolder = join(parent, "skills", name);
    mkdirSync(skillFolder, { recursive: true });
    writeFileSync(join(skillFolder, "SKILL.md"), skillText);
    return skillFolder;
}

export function buildBody(typedText: string, workingFolder: string, pluginCacheRoot = join(createFolder(), "no cache")): string {
    const instructions = generateInstructionsFile(typedText, workingFolder, pluginCacheRoot);
    const isStopped = instructions.stopBody !== "";
    if (isStopped)
        return instructions.stopBody;
    return readFileSync(instructions.instructionsPath, "utf8");
}

export function getInstructionsPath(repo: string): string {
    return join(repo, ".claude_hooks", "skill-body-emitter", "demo skill-instructions.md");
}

// The program reads the model of the chat from the chat log in the home folder.
export function writeChatLog(home: string, model: string): void {
    const projectFolder = join(home, ".claude", "projects", "demo");
    mkdirSync(projectFolder, { recursive: true });
    writeFileSync(join(projectFolder, `${getSessionId()}.jsonl`), `${JSON.stringify({ type: "assistant", message: { model } })}\n`);
}

function executeProgram(repo: string, skillFolder: string, model: string): string {
    const home = createFolder();
    writeChatLog(home, model);
    const result = spawnSync("bun", [getEmitterPath(), getSessionId()], { cwd: repo, input: `${skillFolder}\n`, env: { ...process.env, HOME: home }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

// The old name stays exported: other files import it.
export { executeProgram as runProgram };

export function getBackupPath(repo: string, name = "demo skill"): string {
    return join(repo, ".claude_hooks", "skill-body-emitter", `${name}-SKILL.md`);
}

export function getNewBodyPath(repo: string, name = "demo skill"): string {
    return join(repo, ".claude_hooks", "skill-body-emitter", `${name}-new-body.md`);
}

export function createPlugin(folder: string): void {
    mkdirSync(join(folder, ".claude-plugin"), { recursive: true });
    writeFileSync(join(folder, ".claude-plugin", "plugin.json"), "{}\n");
}

export function assertStopped(body: string, repo: string, reasonPath: string): void {
    assert.ok(!body.includes(getFullBodyMark()), body);
    assert.ok(body.includes(reasonPath), body);
    assert.ok(!existsSync(join(repo, ".claude_hooks")), body);
    assert.ok(!existsSync(join(repo, ".gitignore")), body);
}

export function readPrintedCommand(body: string, start: string): string {
    for (const line of body.split("\n")) {
        const startIndex = line.indexOf(start);
        const isFound = startIndex !== -1;
        if (isFound)
            return line.slice(startIndex).split("`")[0]!;
    }
    throw new Error(`no printed command starts with ${start}:\n${body}`);
}

export function executeShell(command: string): string {
    const result = spawnSync("bash", ["-c", command], { encoding: "utf8" });
    assert.equal(result.status, 0, `${command}\n${result.stderr}`);
    return result.stdout;
}
