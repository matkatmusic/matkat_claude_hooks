// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function getEmitterPath(): string {
    return `${import.meta.dirname}/skillBodyEmitter.ts`;
}

export function getDeadSource(): string {
    return "// const dead = 1;\nconst alive = 2;\n";
}

export function getCleanSource(): string {
    return "const alive = 2;\n";
}

export function createFolder(): string {
    return realpathSync(mkdtempSync(`${tmpdir()}/clear dead body-`));
}

export function createDeadFile(fileName: string): { folder: string; path: string } {
    const folder = createFolder();
    writeFileSync(`${folder}/${fileName}`, getDeadSource());
    return { folder, path: `${folder}/${fileName}` };
}

export function spawnEmitter(folder: string, typedText: string, home = process.env.HOME): ReturnType<typeof spawnSync> {
    return spawnSync("bun", [getEmitterPath()], { cwd: folder, input: typedText, env: { ...process.env, HOME: home }, encoding: "utf8" });
}
