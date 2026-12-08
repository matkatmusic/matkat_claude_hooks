// The rename program changes an exported function and every use of it.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { renameExportedFunction } from "./renameExportedFunction.ts";
import { createRepo, getSourceText, listLeftForYouLines, readRepoFile } from "./renameDebtTestHelper.ts";

interface RenamedFixture {
    repo: string;
    run: SpawnSyncReturns<string>;
}

// A module that already uses two names: one as a value, one as an import.
function getTakenNamesText(): string {
    return `import { readFileSync } from "node:fs";\n${getSourceText()}const readValue = readFileSync;\n`;
}

// a.ts declares getValue, b.ts imports it, c.ts has its own getValue.
function getFixtureFiles(): Record<string, string> {
    return {
        "a.ts": getSourceText(),
        "b.ts": `import { getValue } from "./a.ts";\nexport const total = getValue();\nconsole.log("getValue failed");\n`,
        "c.ts": getSourceText(),
        "d.ts": `import { getValue } from "./c.ts";\nexport const other = getValue();\n`,
        "e.ts": `import { getValue } from "./a.ts";\nexport const tools = { getValue };\nexport const used = tools.getValue();\n`,
        "f.js": `// getValue\n`,
        "g.ts": getTakenNamesText(),
        "h.ts": `function getOther(): number {\n    return 2;\n}\nexport { getOther };\n`,
        "i.ts": `export { getOther } from "./h.ts";\n`,
        "j.ts": `import { getOther } from "./i.ts";\nexport const sum = getOther();\n`,
    };
}

// One repo and one program run for all tests.
function createRenamedFixture(): RenamedFixture {
    const repo = createRepo(getFixtureFiles());
    const programPath = `${import.meta.dirname}/renameExportedFunction.ts`;
    const run = spawnSync("bun", [programPath, "a.ts", "getValue", "readValue"], { cwd: repo, encoding: "utf8" });
    return { repo, run };
}

function assertTheDeclarationAndTheImporterCallChange({ repo, run }: RenamedFixture): void {
    // The program ends without an error.
    assert.equal(run.status, 0, run.stderr);
    // The declaration has the new name.
    assert.equal(readRepoFile(repo, "a.ts"), getSourceText().replace("getValue", "readValue"));
    // The import and the call in the importer have the new name.
    assert.equal(readRepoFile(repo, "b.ts"), `import { readValue } from "./a.ts";\nexport const total = readValue();\nconsole.log("getValue failed");\n`);
    // The last line counts the three changed files.
    const outputLines = run.stdout.trim().split("\n");
    assert.equal(JSON.parse(outputLines.at(-1)!).changedFiles, 3);
}

function assertTheSameNameInAnotherModuleStays({ repo, run }: RenamedFixture): void {
    // The program ends without an error.
    assert.equal(run.status, 0, run.stderr);
    // The rename did happen in a.ts.
    assert.notEqual(readRepoFile(repo, "a.ts"), getSourceText());
    // The other module keeps its function.
    assert.equal(readRepoFile(repo, "c.ts"), getSourceText());
    // The user of the other module keeps its import and its call.
    assert.equal(readRepoFile(repo, "d.ts"), `import { getValue } from "./c.ts";\nexport const other = getValue();\n`);
}

function assertANameWithoutAnAllowedVerbThrows({ repo }: RenamedFixture): void {
    // c.ts exports getValue, so only the new name is wrong.
    assert.throws(renameExportedFunction.bind(null, repo, `${repo}/c.ts`, "getValue", "valueOfThing"));
    // The file does not change.
    assert.equal(readRepoFile(repo, "c.ts"), getSourceText());
}

function assertANameTheFileDoesNotExportThrows({ repo }: RenamedFixture): void {
    // The new name is good, but c.ts has no export with the old name.
    assert.throws(renameExportedFunction.bind(null, repo, `${repo}/c.ts`, "getMissing", "readValue"));
    // The file does not change.
    assert.equal(readRepoFile(repo, "c.ts"), getSourceText());
}

function assertTheOldNameInATextLiteralIsLeftOver({ run }: RenamedFixture): void {
    // The program ends without an error.
    assert.equal(run.status, 0, run.stderr);
    // The text literal on line 3 of b.ts is in the left over list.
    const leftForYouLines = listLeftForYouLines(run);
    assert.ok(leftForYouLines.includes(`left for you: b.ts:3: console.log("getValue failed");`), run.stdout);
}

function assertARenameToANameTheFileAlreadyHasThrows({ repo }: RenamedFixture): void {
    // g.ts already has a value with the new name.
    assert.throws(renameExportedFunction.bind(null, repo, `${repo}/g.ts`, "getValue", "readValue"));
    // g.ts already imports a value with the new name.
    assert.throws(renameExportedFunction.bind(null, repo, `${repo}/g.ts`, "getValue", "readFileSync"));
    // The file does not change.
    assert.equal(readRepoFile(repo, "g.ts"), getTakenNamesText());
}

function assertAShorthandPropertyKeepsItsKey({ repo, run }: RenamedFixture): void {
    // The program ends without an error.
    assert.equal(run.status, 0, run.stderr);
    // The key stays, the value has the new name, and the call through the object stays.
    assert.equal(readRepoFile(repo, "e.ts"), `import { readValue } from "./a.ts";\nexport const tools = { getValue: readValue };\nexport const used = tools.getValue();\n`);
}

function assertTheOldNameInAJsFileIsLeftOver({ run }: RenamedFixture): void {
    // The comment on line 1 of f.js is in the left over list.
    const leftForYouLines = listLeftForYouLines(run);
    assert.ok(leftForYouLines.includes(`left for you: f.js:1: // getValue`), run.stdout);
}

function assertALaterExportAndAReExportGetTheNewName({ repo }: RenamedFixture): void {
    // h.ts exports the function after its declaration.
    renameExportedFunction(repo, `${repo}/h.ts`, "getOther", "readOther");
    // The declaration and the export both have the new name.
    assert.equal(readRepoFile(repo, "h.ts"), `function readOther(): number {\n    return 2;\n}\nexport { readOther };\n`);
    // The re-export and its importer have the new name too.
    assert.equal(readRepoFile(repo, "i.ts"), `export { readOther } from "./h.ts";\n`);
    assert.equal(readRepoFile(repo, "j.ts"), `import { readOther } from "./i.ts";\nexport const sum = readOther();\n`);
}

function main(): void {
    const fixture = createRenamedFixture();
    test("test_rename_changes_a_later_export_and_a_re_export", assertALaterExportAndAReExportGetTheNewName.bind(null, fixture));
    test("test_rename_to_a_name_the_file_already_has_throws", assertARenameToANameTheFileAlreadyHasThrows.bind(null, fixture));
    test("test_shorthand_property_keeps_its_key_after_the_rename", assertAShorthandPropertyKeepsItsKey.bind(null, fixture));
    test("test_old_name_in_a_js_file_is_reported_as_left_over", assertTheOldNameInAJsFileIsLeftOver.bind(null, fixture));
    test("test_rename_changes_the_declaration_and_the_call_in_an_importer", assertTheDeclarationAndTheImporterCallChange.bind(null, fixture));
    test("test_rename_leaves_a_function_with_the_same_name_in_another_module", assertTheSameNameInAnotherModuleStays.bind(null, fixture));
    test("test_rename_with_a_name_without_an_allowed_verb_throws", assertANameWithoutAnAllowedVerbThrows.bind(null, fixture));
    test("test_rename_of_a_name_the_file_does_not_export_throws", assertANameTheFileDoesNotExportThrows.bind(null, fixture));
    test("test_old_name_in_a_text_literal_is_reported_as_left_over", assertTheOldNameInATextLiteralIsLeftOver.bind(null, fixture));
}

if (import.meta.main) {
    main();
}
