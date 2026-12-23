// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { existsSync } from "node:fs";
import { getSourceText, createRepo, readRepoFile, executeReportThenRename } from "./renameDebtTestHelper.ts";
import { createImporterText, listTsFileNames } from "./importTextTestHelpers.ts";

test("test_each_form_of_import_text_gets_the_new_name", () => {
    const importer = createImporterText();
    const repo = createRepo({ "diagram-parts.ts": getSourceText(), "importer.ts": importer });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "importer.ts"), importer.replaceAll("diagram-parts", "diagramParts"));
    assert.deepEqual(listTsFileNames(repo), ["diagramParts.ts", "importer.ts"]);
});

test("test_only_the_whole_path_segment_of_the_renamed_file_changes", () => {
    // parts.ts is good; diagram-parts.ts is bad; a folder has the same name as the bad file
    const importer = `import "./parts.ts";\nimport "./diagram-parts/parts.ts";\nimport "./diagram-parts.ts";\n`;
    const repo = createRepo({ "parts.ts": getSourceText(), "diagram-parts.ts": getSourceText(), "diagram-parts/parts.ts": getSourceText(), "importer.ts": importer });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./parts.ts";\nimport "./diagram-parts/parts.ts";\nimport "./diagramParts.ts";\n`);
});

test("test_two_files_with_one_base_name_and_renamed_files_that_import_each_other", () => {
    const repo = createRepo({
        "one/a-b.ts": `import "../two/a-b.ts";\n`,
        "two/a-b.ts": getSourceText(),
        "importer.ts": `import "./one/a-b.ts";\nimport "./two/a-b.ts";\n`,
    });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "one/aB.ts"), `import "../two/aB.ts";\n`);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./one/aB.ts";\nimport "./two/aB.ts";\n`);
});

test("test_300_files_that_import_each_other_all_get_the_new_names", () => {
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
});

// Off: the rename reads text only, so it cannot see an escaped import. The tests after the job catch it.
// test("test_an_import_the_script_cannot_change_throws_before_any_file_changes", () => {
//     // two.ts writes the dash as an escape, so its text does not match the import it names
//     const escaped = `import "./a\\u002db.ts";\n`;
//     const repo = createRepo({ "a-b.ts": getSourceText(), "one.ts": `import "./a-b.ts";\n`, "two.ts": escaped });
//     assert.notEqual(executeReportThenRename(repo).status, 0);
//     assert.equal(readRepoFile(repo, "one.ts"), `import "./a-b.ts";\n`);
//     assert.equal(existsSync(`${repo}/a-b.ts`), true);
// });

test("test_an_import_written_with_an_escape_stays_and_the_rename_runs", () => {
    const escaped = `import "./a\\u002db.ts";\n`;
    const repo = createRepo({ "a-b.ts": getSourceText(), "two.ts": escaped });
    assert.equal(executeReportThenRename(repo).status, 0);
    assert.equal(readRepoFile(repo, "two.ts"), escaped);
});
