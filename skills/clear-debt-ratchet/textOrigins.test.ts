// The text of a program expression decides if an export can start in a plain test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { BlockReason, listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts and the other files into a new folder, and traces a.ts.
function loadFactsOfSource(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

// The reason of the export named run, or undefined when it can start in a test.
function findRunReason(body: string, before: string = "", otherFiles: Record<string, string> = {}): BlockReason | undefined {
    const facts = loadFactsOfSource(`${before}\nexport function run() {\n${body}\n}\n`, otherFiles);
    for (const entry of facts.untestable) {
        const isRunEntry = entry.functionName === "run";
        if (isRunEntry)
            return entry.reason;
    }
    return undefined;
}

function getChildImportText(): string {
    return `import { execFileSync, execSync, spawn, spawnSync } from "node:child_process";\n`;
}

function assertAProgramPathMadeWithJoinOrResolveIsNamedByItsLastPart(): void {
    const before = `${getChildImportText()}import { join, resolve } from "node:path";\nconst LINT = resolve(import.meta.dirname, "..", "eslint");\nconst PANE = join("/usr/bin", "tmux");`;
    assert.equal(findRunReason("spawnSync(LINT);", before), undefined);
    assert.equal(findRunReason("spawnSync(PANE);", before), BlockReason.Blocked);
}

test("test_a_program_path_made_with_join_or_resolve_is_named_by_its_last_part", assertAProgramPathMadeWithJoinOrResolveIsNamedByItsLastPart);
