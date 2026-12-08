// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync } from "node:fs";
import { getSourceText, createRepo, readRepoFile, executeReportThenRename } from "./renameDebtTestHelper.ts";

function listTsFileNames(repo: string): string[] {
    const tsFileNames: string[] = [];
    for (const name of readdirSync(repo)) {
        const isTsFile = name.endsWith(".ts");
        if (isTsFile)
            tsFileNames.push(name);
    }
    tsFileNames.sort();
    return tsFileNames;
}

function createImporterText(): string {
    const importerLines = [
        `import { a } from "./diagram-parts.ts";`,
        `import { b } from './diagram-parts';`,
        `import "./diagram-parts.js";`,
        `export * from "./diagram-parts.ts";`,
        "const c = await import(`./diagram-parts.ts`);",
        `const d = require('./diagram-parts');`,
        "",
    ];
    return importerLines.join("\n");
}

function assertEachFormOfImportTextGetsTheNewName(): void {
    const importer = createImporterText();
    const repo = createRepo({ "diagram-parts.ts": getSourceText(), "importer.ts": importer });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "importer.ts"), importer.replaceAll("diagram-parts", "diagramParts"));
    assert.deepEqual(listTsFileNames(repo), ["diagramParts.ts", "importer.ts"]);
}

function assertOnlyTheWholePathSegmentOfTheRenamedFileChanges(): void {
    // parts.ts is good; diagram-parts.ts is bad; a folder has the same name as the bad file
    const importer = `import "./parts.ts";\nimport "./diagram-parts/parts.ts";\nimport "./diagram-parts.ts";\n`;
    const repo = createRepo({ "parts.ts": getSourceText(), "diagram-parts.ts": getSourceText(), "diagram-parts/parts.ts": getSourceText(), "importer.ts": importer });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./parts.ts";\nimport "./diagram-parts/parts.ts";\nimport "./diagramParts.ts";\n`);
}

function assertTwoFilesWithOneBaseNameAndRenamedFilesThatImportEachOther(): void {
    const repo = createRepo({
        "one/a-b.ts": `import "../two/a-b.ts";\n`,
        "two/a-b.ts": getSourceText(),
        "importer.ts": `import "./one/a-b.ts";\nimport "./two/a-b.ts";\n`,
    });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "one/aB.ts"), `import "../two/aB.ts";\n`);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./one/aB.ts";\nimport "./two/aB.ts";\n`);
}

function assert300FilesThatImportEachOtherAllGetTheNewNames(): void {
    const fileCount = 300;
    const files: Record<string, string> = {};
    for (let index = 0; index < fileCount; index++)
        files[`part-${index}.ts`] = `import "./part-${(index + 1) % fileCount}.ts";\nimport "./part-${(index + 7) % fileCount}";\n`;
    const repo = createRepo(files);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    // the output stays short: no line for each renamed or changed file
    assert.ok(run.stdout.split("\n").length < 10);
    for (let index = 0; index < fileCount; index++)
        assert.equal(readRepoFile(repo, `part${index}.ts`), `import "./part${(index + 1) % fileCount}.ts";\nimport "./part${(index + 7) % fileCount}";\n`);
}

function assertAnImportTheScriptCannotChangeThrowsBeforeAnyFileChanges(): void {
    // two.ts writes the dash as an escape, so its text does not match the import it names
    const escaped = `import "./a\\u002db.ts";\n`;
    const repo = createRepo({ "a-b.ts": getSourceText(), "one.ts": `import "./a-b.ts";\n`, "two.ts": escaped });
    assert.notEqual(executeReportThenRename(repo).status, 0);
    assert.equal(readRepoFile(repo, "one.ts"), `import "./a-b.ts";\n`);
    assert.equal(existsSync(`${repo}/a-b.ts`), true);
}

test("test_each_form_of_import_text_gets_the_new_name", assertEachFormOfImportTextGetsTheNewName);

test("test_only_the_whole_path_segment_of_the_renamed_file_changes", assertOnlyTheWholePathSegmentOfTheRenamedFileChanges);

test("test_two_files_with_one_base_name_and_renamed_files_that_import_each_other", assertTwoFilesWithOneBaseNameAndRenamedFilesThatImportEachOther);

test("test_300_files_that_import_each_other_all_get_the_new_names", assert300FilesThatImportEachOtherAllGetTheNewNames);

test("test_an_import_the_script_cannot_change_throws_before_any_file_changes", assertAnImportTheScriptCannotChangeThrowsBeforeAnyFileChanges);
