#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname } from "node:path";
import { scanSourceText, listMessagesWithRuleId } from "../../debt-ratchet/lintRuleTestHelper.ts";
import { getCamelCaseFileName } from "./renameDebtFiles.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { buildSkillBody } from "./SkillBodyEmitter.ts";
import { writeFixWorkflowCopy, getPromptsFolder } from "./writeFixWorkflow.ts";

const REPORT_PATH = `${import.meta.dirname}/../../debt-ratchet/debtRatchetReport.ts`;
const RENAME_PATH = `${import.meta.dirname}/renameDebtFiles.ts`;
const SOURCE = "export function getValue(): number {\n    return 1;\n}\n";

const NAME_CASES: [string, string][] = [
    ["diagram-parts.ts", "diagramParts.ts"],
    ["diagram-parts.test.ts", "diagramParts.test.ts"],
    ["my-HTML_file.v2.ts", "myHTMLFile.v2.ts"],
    ["SkillBodyEmitter.ts", "skillBodyEmitter.ts"],
    ["HTMLParser.ts", "htmlParser.ts"],
    ["URL.ts", "url.ts"],
    ["_private_helpers.ts", "privateHelpers.ts"],
    ["step_2_run.d.ts", "step2Run.d.ts"],
];

for (const [oldName, newName] of NAME_CASES) {
    test(`test_${oldName}_becomes_${newName}_and_passes_the_real_rule`, () => {
        assert.equal(getCamelCaseFileName(oldName), newName);
        assert.equal(listMessagesWithRuleId(scanSourceText(newName, SOURCE), "check-file/filename-naming-convention").length, 0);
    });
}

for (const oldName of ["2-way.ts", "---.ts", ".hidden.ts"]) {
    test(`test_${oldName}_has_no_good_name_and_throws`, () => {
        assert.throws(() => getCamelCaseFileName(oldName), /no name/);
    });
}

function createRepo(files: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/rename debt-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    spawnSync("git", ["config", "user.email", "test@test.com"], { cwd: repo });
    spawnSync("git", ["config", "user.name", "test"], { cwd: repo });
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(`${repo}/${path}`), { recursive: true });
        writeFileSync(`${repo}/${path}`, text);
    }
    return repo;
}

function runBun(repo: string, scriptPath: string): SpawnSyncReturns<string> {
    return spawnSync("bun", [scriptPath], { cwd: repo, encoding: "utf8" });
}

// The real report writes the log, then the rename script reads it. The log is removed after.
function runReportThenRename(repo: string): SpawnSyncReturns<string> {
    const report = runBun(repo, REPORT_PATH);
    assert.equal(report.status, 0, report.stderr);
    const run = runBun(repo, RENAME_PATH);
    rmSync(readDebtPaths(repo).logPath);
    return run;
}

function readRepoFile(repo: string, path: string): string {
    return readFileSync(`${repo}/${path}`, "utf8");
}

test("test_each_form_of_import_text_gets_the_new_name", () => {
    const importer = [
        `import { a } from "./diagram-parts.ts";`,
        `import { b } from './diagram-parts';`,
        `import "./diagram-parts.js";`,
        `export * from "./diagram-parts.ts";`,
        "const c = await import(`./diagram-parts.ts`);",
        `const d = require('./diagram-parts');`,
        "",
    ].join("\n");
    const repo = createRepo({ "diagram-parts.ts": SOURCE, "importer.ts": importer });
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "importer.ts"), importer.replaceAll("diagram-parts", "diagramParts"));
    assert.deepEqual(readdirSync(repo).filter((name) => name.endsWith(".ts")).sort(), ["diagramParts.ts", "importer.ts"]);
});

test("test_only_the_whole_path_segment_of_the_renamed_file_changes", () => {
    // parts.ts is good; diagram-parts.ts is bad; a folder has the same name as the bad file
    const importer = `import "./parts.ts";\nimport "./diagram-parts/parts.ts";\nimport "./diagram-parts.ts";\n`;
    const repo = createRepo({ "parts.ts": SOURCE, "diagram-parts.ts": SOURCE, "diagram-parts/parts.ts": SOURCE, "importer.ts": importer });
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./parts.ts";\nimport "./diagram-parts/parts.ts";\nimport "./diagramParts.ts";\n`);
});

test("test_two_files_with_one_base_name_and_renamed_files_that_import_each_other", () => {
    const repo = createRepo({
        "one/a-b.ts": `import "../two/a-b.ts";\n`,
        "two/a-b.ts": SOURCE,
        "importer.ts": `import "./one/a-b.ts";\nimport "./two/a-b.ts";\n`,
    });
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "one/aB.ts"), `import "../two/aB.ts";\n`);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./one/aB.ts";\nimport "./two/aB.ts";\n`);
});

test("test_the_test_files_of_a_listed_file_are_renamed_one_time", () => {
    const repo = createRepo({ "a-b.ts": SOURCE, "a-b.test.ts": `import "./a-b.ts";\n`, "tests/a-b.test.ts": `import "../a-b.ts";\n` });
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "aB.test.ts"), `import "./aB.ts";\n`);
    assert.equal(readRepoFile(repo, "tests/aB.test.ts"), `import "../aB.ts";\n`);
    assert.equal(existsSync(`${repo}/a-b.test.ts`), false);
});

test("test_after_the_script_a_new_report_has_no_file_name_items", () => {
    const repo = createRepo({ "a-b.ts": SOURCE, "c_d.ts": SOURCE, "Name.ts": SOURCE });
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-q", "-m", "files"], { cwd: repo });
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readdirSync(repo).includes("name.ts"));
    // old check, off: the script printed a git command, and the test ran it
    // const command = run.stdout.match(/Stage it with: (git .+)$/m)![1];
    // assert.equal(spawnSync("sh", ["-c", command]).status, 0);
    // a change of letter case only: the script gives git the new name itself
    const listed = spawnSync("git", ["ls-files"], { cwd: repo, encoding: "utf8" }).stdout.split("\n");
    assert.ok(listed.includes("name.ts"));
    assert.equal(listed.includes("Name.ts"), false);
    assert.equal(runBun(repo, REPORT_PATH).status, 0);
    const logPath = readDebtPaths(repo).logPath;
    assert.equal(JSON.parse(readFileSync(logPath, "utf8")).isFileNameLayer, undefined);
    rmSync(logPath);
});

for (const [caseName, files] of [
    ["the_new_name_is_taken", { "a-b.ts": SOURCE, "aB.ts": "export const kept = 1;\n" }],
    ["two_files_get_the_same_new_name", { "a-b.ts": SOURCE, "a_b.ts": SOURCE }],
    ["one_file_has_no_good_name", { "a-b.ts": SOURCE, "2-way.ts": SOURCE }],
] as [string, Record<string, string>][]) {
    test(`test_when_${caseName}_the_script_throws_and_changes_nothing`, () => {
        const repo = createRepo({ ...files, "importer.ts": `import "./a-b.ts";\n` });
        const run = runReportThenRename(repo);
        assert.notEqual(run.status, 0);
        for (const [path, text] of Object.entries(files))
            assert.equal(readRepoFile(repo, path), text);
        assert.equal(readRepoFile(repo, "importer.ts"), `import "./a-b.ts";\n`);
    });
}

test("test_300_files_that_import_each_other_all_get_the_new_names", () => {
    const fileCount = 300;
    const files: Record<string, string> = {};
    for (let index = 0; index < fileCount; index++)
        files[`part-${index}.ts`] = `import "./part-${(index + 1) % fileCount}.ts";\nimport "./part-${(index + 7) % fileCount}";\n`;
    const repo = createRepo(files);
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    // the output stays short: no line for each renamed or changed file
    assert.ok(run.stdout.split("\n").length < 10);
    for (let index = 0; index < fileCount; index++)
        assert.equal(readRepoFile(repo, `part${index}.ts`), `import "./part${(index + 1) % fileCount}.ts";\nimport "./part${(index + 7) % fileCount}";\n`);
});

// Obsolete: the script now changes a name that has its file ending in package.json. It still prints a name with no ending.
// test("test_lines_that_name_the_old_file_outside_import_text_are_printed_and_kept", () => {
//     const packageJson = `{ "scripts": { "go": "bun a-b.ts" } }\n`;
//     const repo = createRepo({ "a-b.ts": SOURCE, "package.json": packageJson, "page.html": `<script src="./a-b"></script>\n` });
//     const run = runReportThenRename(repo);
//     assert.equal(run.status, 0, run.stderr);
//     assert.equal(readRepoFile(repo, "package.json"), packageJson);
//     assert.ok(run.stdout.includes("package.json:1:"));
//     assert.ok(run.stdout.includes("page.html:1:"));
// });

test("test_a_name_with_no_file_ending_is_printed_and_kept", () => {
    const pageText = `<script src="./a-b"></script>\n`;
    const repo = createRepo({ "a-b.ts": SOURCE, "page.html": pageText });
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "page.html"), pageText);
    assert.ok(run.stdout.includes("page.html:1:"));
});

test("test_a_file_in_a_submodule_is_renamed_and_imports_across_it_change", () => {
    const inner = createRepo({ "a-b.ts": SOURCE });
    spawnSync("git", ["add", "-A"], { cwd: inner });
    spawnSync("git", ["commit", "-q", "-m", "inner"], { cwd: inner });
    const repo = createRepo({ "importer.ts": `import "./sub/a-b.ts";\n` });
    const added = spawnSync("git", ["-c", "protocol.file.allow=always", "submodule", "add", "-q", inner, "sub"], { cwd: repo, encoding: "utf8" });
    assert.equal(added.status, 0, added.stderr);
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(`${repo}/sub/aB.ts`), true);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./sub/aB.ts";\n`);
});

test("test_the_script_throws_for_a_log_that_is_not_a_file_name_log", () => {
    const repo = createRepo({ "goodName.ts": SOURCE });
    assert.notEqual(runReportThenRename(repo).status, 0);
});

test("test_an_import_the_script_cannot_change_throws_before_any_file_changes", () => {
    // two.ts writes the dash as an escape, so its text does not match the import it names
    const escaped = `import "./a\\u002db.ts";\n`;
    const repo = createRepo({ "a-b.ts": SOURCE, "one.ts": `import "./a-b.ts";\n`, "two.ts": escaped });
    assert.notEqual(runReportThenRename(repo).status, 0);
    assert.equal(readRepoFile(repo, "one.ts"), `import "./a-b.ts";\n`);
    assert.equal(existsSync(`${repo}/a-b.ts`), true);
});

// The log that the real report writes for a repo with one bad file name.
function writeRealNameLog(): { repo: string; logPath: string } {
    const repo = createRepo({ "diagram-parts.ts": SOURCE });
    assert.equal(runBun(repo, REPORT_PATH).status, 0);
    return { repo, logPath: readDebtPaths(repo).logPath };
}

test("test_a_file_name_log_gives_the_rename_step_and_writes_no_fix_prompt", () => {
    const { repo, logPath } = writeRealNameLog();
    const body = buildSkillBody("", repo, logPath, 150);
    assert.ok(body.includes(basename(RENAME_PATH)));
    assert.equal(body.includes(".workflow.js"), false);
    assert.equal(existsSync(getPromptsFolder(repo)), false);
    rmSync(logPath);
});

test("test_the_workflow_writer_throws_for_a_file_name_log_and_writes_no_fix_prompt", () => {
    const { repo, logPath } = writeRealNameLog();
    const fixFiles = Object.keys(JSON.parse(readFileSync(logPath, "utf8")).files);
    assert.throws(() => writeFixWorkflowCopy(1, 1, repo, logPath, fixFiles), /renameDebtFiles/);
    assert.equal(existsSync(getPromptsFolder(repo)), false);
    rmSync(logPath);
});

function readGitOutput(folder: string, gitArguments: string[]): string[] {
    const run = spawnSync("git", gitArguments, { cwd: folder, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.split("\n").filter((line) => line !== "").sort();
}

function commitAll(repo: string): void {
    readGitOutput(repo, ["add", "-A"]);
    readGitOutput(repo, ["commit", "-q", "-m", "files"]);
}

test("test_git_gets_the_new_names_of_a_letter_case_renamed_file_and_its_test_files", () => {
    const repo = createRepo({ "Name.ts": SOURCE, "Name.test.ts": SOURCE, "tests/Name.test.ts": SOURCE });
    commitAll(repo);
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), ["name.test.ts", "name.ts", "tests/name.test.ts"]);
});

test("test_a_rename_that_changes_more_than_letter_case_is_not_staged", () => {
    const repo = createRepo({ "a-b.ts": SOURCE });
    commitAll(repo);
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), ["a-b.ts"]);
    assert.deepEqual(readGitOutput(repo, ["diff", "--cached", "--name-only"]), []);
});

test("test_an_untracked_letter_case_rename_changes_only_the_disk", () => {
    const repo = createRepo({ "Name.ts": SOURCE });
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readdirSync(repo).filter((name) => name.endsWith(".ts")), ["name.ts"]);
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), []);
});

test("test_a_file_that_git_knows_by_the_new_name_gets_only_a_disk_rename", () => {
    const repo = createRepo({ "name.ts": SOURCE });
    commitAll(repo);
    renameSync(`${repo}/name.ts`, `${repo}/Name.ts`);
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readdirSync(repo).includes("name.ts"));
    assert.deepEqual(readGitOutput(repo, ["ls-files"]), ["name.ts"]);
});

test("test_the_staged_text_of_a_letter_case_renamed_file_stays_the_old_text", () => {
    const repo = createRepo({ "Name.ts": `import "./a-b.ts";\n`, "a-b.ts": SOURCE });
    commitAll(repo);
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "name.ts"), `import "./aB.ts";\n`);
    assert.deepEqual(readGitOutput(repo, ["show", ":name.ts"]), [`import "./a-b.ts";`]);
});

test("test_a_letter_case_rename_in_a_submodule_is_staged_in_the_submodule", () => {
    const inner = createRepo({ "Name.ts": SOURCE });
    commitAll(inner);
    const repo = createRepo({ "importer.ts": `import "./sub/Name.ts";\n` });
    readGitOutput(repo, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", inner, "sub"]);
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readGitOutput(`${repo}/sub`, ["ls-files"]), ["name.ts"]);
});

function renameTexts(files: Record<string, string>): { repo: string; run: SpawnSyncReturns<string> } {
    const repo = createRepo({ "a-b.ts": SOURCE, "tests/c-d.ts": SOURCE, ...files });
    const run = runReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    return { repo, run };
}

function readCommentLineCount(run: SpawnSyncReturns<string>): number {
    return Number(run.stdout.match(/comment lines with an old name: (\d+)/)![1]);
}

function listLeftForYouLines(run: SpawnSyncReturns<string>): string[] {
    return run.stdout.split("\n").filter((line) => line.startsWith("left for you:"));
}

// [case name, file path, text with the old names]. The new text has a-b. as aB. and c-d. as cD.
const CHANGED_TEXT_CASES: [string, string, string][] = [
    ["bunfig_toml_preload", "bunfig.toml", `[test]\npreload = ["./a-b.ts"]\n`],
    ["package_json_script_path_from_the_repo_top", "package.json", `{ "scripts": { "test": "bun tests/c-d.ts" } }\n`],
    ["other_json_file", "config/settings.json", `{ "entry": "../a-b.ts" }\n`],
    ["mock_module_path", "user.test.ts", `mock.module("./a-b.ts", () => ({}));\n`],
    ["new_url_path", "user.ts", `const url = new URL("./a-b.ts", import.meta.url);\n`],
    ["name_with_no_folder_in_a_string_list", "user.ts", `const names = ["a-b.ts", "other.ts"];\n`],
    ["import_text_inside_a_template_string", "user.ts", "const text = `import { x } from \"./a-b.ts\";`;\n"],
    ["import_in_a_spec_file", "user.spec.ts", `import "./a-b.ts";\n`],
    ["shell_script_path_from_the_repo_top", "scripts/go.sh", `bun tests/c-d.ts\n`],
    ["path_to_the_parent_folder", "sub/user.ts", `const path = "../a-b.ts";\n`],
    ["dot_path_from_the_repo_top_in_a_nested_file", "sub/user.ts", `const args = ["./tests/c-d.ts"];\n`],
    ["js_ending_for_a_ts_file", "user.ts", `mock.module("./a-b.js");\n`],
    ["html_script_tag", "page.html", `<script src="./a-b.ts"></script>\n`],
    ["code_after_a_regex_with_two_slashes", "user.ts", `const pattern = /https?:\\/\\//; const path = "./a-b.ts";\n`],
    ["code_after_two_slashes_in_a_template_string", "user.ts", "const text = `http://x ${1} ./a-b.ts`;\n"],
    ["code_after_two_slashes_after_a_template_expression", "user.ts", "const text = `${1} http://x`; const path = \"./a-b.ts\";\n"],
    ["name_inside_a_template_string_after_a_template_expression", "user.ts", "const text = `${1} http://x ./a-b.ts`;\n"],
];

for (const [caseName, path, text] of CHANGED_TEXT_CASES) {
    test(`test_${caseName}_gets_the_new_file_name`, () => {
        const { repo, run } = renameTexts({ [path]: text });
        assert.equal(readRepoFile(repo, path), text.replaceAll("a-b.", "aB.").replaceAll("c-d.", "cD."));
        assert.deepEqual(listLeftForYouLines(run), []);
    });
}

test("test_a_line_with_code_and_a_trailing_comment_changes_the_code_part_only", () => {
    const { repo, run } = renameTexts({ "user.ts": `const path = "./a-b.ts"; // ./a-b.ts\n` });
    assert.equal(readRepoFile(repo, "user.ts"), `const path = "./aB.ts"; // ./a-b.ts\n`);
    assert.equal(readCommentLineCount(run), 1);
    assert.deepEqual(listLeftForYouLines(run), []);
});

test("test_comment_lines_keep_the_old_name_and_are_counted_not_printed", () => {
    const files = {
        "user.ts": `// ./a-b.ts\n/* ./a-b.ts\n   ./a-b.ts */\n`,
        "bunfig.toml": `# ./a-b.ts\n`,
        "scripts/go.sh": `# ./a-b.ts\n`,
        "page.html": `<!-- ./a-b.ts -->\n`,
    };
    const { repo, run } = renameTexts(files);
    for (const [path, text] of Object.entries(files))
        assert.equal(readRepoFile(repo, path), text);
    assert.equal(readCommentLineCount(run), 6);
    assert.deepEqual(listLeftForYouLines(run), []);
});

test("test_an_import_inside_a_block_comment_of_a_whole_file_stays_and_is_counted", () => {
    const text = `/* Disabled.\nimport { x } from "./a-b.ts";\n*/\n`;
    const { repo, run } = renameTexts({ "user.spec.ts": text });
    assert.equal(readRepoFile(repo, "user.spec.ts"), text);
    assert.equal(readCommentLineCount(run), 1);
});

test("test_a_markdown_file_is_not_changed_and_its_lines_are_counted_with_the_comment_lines", () => {
    const { repo, run } = renameTexts({ "README.md": `run ./a-b.ts\n` });
    assert.equal(readRepoFile(repo, "README.md"), `run ./a-b.ts\n`);
    assert.equal(readCommentLineCount(run), 1);
    assert.deepEqual(listLeftForYouLines(run), []);
});

test("test_a_name_with_no_file_ending_or_a_longer_name_is_not_changed", () => {
    const text = `const names = ["a-b", "my-a-b.ts", "./my-a-b.ts"];\n`;
    const { repo } = renameTexts({ "user.ts": text, "page.html": `<div class="a-b"></div>\n` });
    assert.equal(readRepoFile(repo, "user.ts"), text);
    assert.equal(readRepoFile(repo, "page.html"), `<div class="a-b"></div>\n`);
});

test("test_a_path_to_a_file_of_the_same_name_that_is_not_renamed_stays", () => {
    const text = `mock.module("./vendor/a-b.ts");\nconst path = "./a-b.ts";\n`;
    const { repo } = renameTexts({ ".gitignore": "vendor/\n", "vendor/a-b.ts": SOURCE, "user.ts": text });
    assert.equal(readRepoFile(repo, "user.ts"), `mock.module("./vendor/a-b.ts");\nconst path = "./aB.ts";\n`);
    assert.equal(existsSync(`${repo}/vendor/a-b.ts`), true);
});

test("test_a_dot_path_that_names_a_file_next_to_the_holder_is_not_changed_by_the_repo_top_fallback", () => {
    const text = `import "./a-b.ts";\nconst path = "./a-b.ts";\n`;
    const { repo } = renameTexts({ ".gitignore": "sub/a-b.ts\n", "sub/a-b.ts": SOURCE, "sub/user.ts": text });
    assert.equal(readRepoFile(repo, "sub/user.ts"), text);
});

test("test_a_live_line_with_a_path_that_names_no_renamed_file_is_printed_and_kept", () => {
    const text = `const path = "./nowhere/a-b.ts";\n`;
    const { repo, run } = renameTexts({ "user.ts": text });
    assert.equal(readRepoFile(repo, "user.ts"), text);
    assert.equal(listLeftForYouLines(run).length, 1);
});

test("test_files_that_git_ignores_and_node_modules_are_not_read", () => {
    const text = `import "./a-b.ts";\n`;
    const files = { ".gitignore": "skip/\nnode_modules/\n", "skip/user.ts": text, "node_modules/pkg/user.ts": text };
    const { repo, run } = renameTexts(files);
    assert.equal(readRepoFile(repo, "skip/user.ts"), text);
    assert.equal(readRepoFile(repo, "node_modules/pkg/user.ts"), text);
    assert.equal(run.stdout.includes("skip/"), false);
    assert.equal(run.stdout.includes("node_modules"), false);
});

test("test_the_script_throws_when_the_git_rename_fails", () => {
    const repo = createRepo({ "Name.ts": SOURCE });
    commitAll(repo);
    writeFileSync(`${repo}/.git/index.lock`, "");
    const run = runReportThenRename(repo);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /git mv .*failed/);
});
