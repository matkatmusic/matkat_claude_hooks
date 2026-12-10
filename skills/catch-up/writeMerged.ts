#!/usr/bin/env bun
// Writes one merged state file, moves replaced state files to .idleState/archive, and deletes archive files older than 7 days.
import { mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface MergedInput {
    not_done: string[];
    actions: string[];
    questions: string[];
    rules: string[];
    mistakes: string[];
    files: string[];
}

function getSevenDaysInMilliseconds(): number {
    return 7 * 24 * 60 * 60 * 1000;
}

function formatTwoDigits(value: number): string {
    return String(value).padStart(2, "0");
}

export function buildStamp(now: Date): string {
    const date = `${now.getFullYear()}-${formatTwoDigits(now.getMonth() + 1)}-${formatTwoDigits(now.getDate())}`;
    return `${date}-${formatTwoDigits(now.getHours())}${formatTwoDigits(now.getMinutes())}`;
}

function buildMergedState(input: MergedInput) {
    return {
        version: 2,
        not_done: input.not_done,
        nextSteps: { actions: input.actions, questions: input.questions },
        traps: { rules: input.rules, mistakes: input.mistakes },
    };
}

function moveFilesToArchive(folder: string, archive: string, names: string[]): void {
    mkdirSync(archive, { recursive: true });
    for (const name of names)
        renameSync(join(folder, `${name}.json`), join(archive, `${name}.json`));
}

function removeOldArchiveFiles(archive: string, now: Date): void {
    for (const name of readdirSync(archive)) {
        const isOld = now.getTime() - statSync(join(archive, name)).mtimeMs > getSevenDaysInMilliseconds();
        if (isOld)
            unlinkSync(join(archive, name));
    }
}

export function writeMerged(root: string, input: MergedInput, now: Date): void {
    const folder = join(root, ".idleState");
    const archive = join(folder, "archive");
    writeFileSync(join(folder, `${buildStamp(now)}-merged.json`), JSON.stringify(buildMergedState(input), null, 2));
    moveFilesToArchive(folder, archive, input.files);
    removeOldArchiveFiles(archive, now);
}

function main(): void {
    writeMerged(process.cwd(), JSON.parse(readFileSync(process.argv[2], "utf8")), new Date());
}

if (import.meta.main) {
    main();
}
