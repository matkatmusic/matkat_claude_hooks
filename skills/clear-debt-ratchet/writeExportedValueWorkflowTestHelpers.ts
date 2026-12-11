// test-helpers
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import type { ExportedValueJob } from "./exportedValueJobs.ts";

export function createProjectTop(): string {
    return mkdtempSync(`${tmpdir()}/value workflow-`);
}

function createJob(sourcePath: string): ExportedValueJob {
    return { sourcePath, valueNames: ["VALUE"], messages: [{ line: 1, column: 1, message: "m" }], fileSet: [sourcePath] };
}

export function createBatches(): ExportedValueJob[][] {
    return [[createJob("/p/a.ts"), createJob("/p/b.ts")], [createJob("/q/a.ts")]];
}
