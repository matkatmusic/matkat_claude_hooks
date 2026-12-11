// test-helpers
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

export function getSourceWithEachKindOfExport(): string {
    return [
        "export function first() {}",
        "export const second = () => 1;",
        "export default function third() {}",
        "function fourth() {}",
        "export { fourth as renamed };",
        "export class Box { public open() {} private shut() {} static make() {} #hidden() {} }",
        "export const tools = { cut() {}, glue: () => 1, size: 3 };",
        "export interface Shape { side: number }",
        "export const LIMIT = 3;",
        `export { other } from "./b.ts";`,
        `export * from "./b.ts";`,
    ].join("\n");
}

// Writes a.ts and the other files into a new folder, and traces a.ts.
export function getTracedSourceFacts(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}
