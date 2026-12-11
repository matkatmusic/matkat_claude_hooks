// test-helpers
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function createLoadFolder(): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/load check-`));
    writeFileSync(`${folder}/throws.ts`, `throw new Error("boom");\n`);
    writeFileSync(`${folder}/loads.ts`, `export const one = 1;\n`);
    writeFileSync(`${folder}/endless.ts`, `setInterval(() => {}, 1000);\n`);
    writeFileSync(`${folder}/named.ts`, `const lastError: string = "boom";\nthrow new Error(lastError);\n`);
    return folder;
}
