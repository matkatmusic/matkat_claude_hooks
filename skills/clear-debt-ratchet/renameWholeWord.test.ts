import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync, statSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { applyRenames } from "./renameDebtFiles.ts";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";
import { createRenamedRepo, renamePythonModule, renameUserCard } from "./renameWholeWordTestHelpers.ts";

test("test_code_string_with_import_gets_the_new_module_name", () => {
    const { holder } = renamePythonModule('CODE = "import os, a_b; a_b.main()"\n');
    assert.equal(holder, 'CODE = "import os, aB; aB.main()"\n');
});

test("test_f_string_code_with_fields_gets_the_new_module_name", () => {
    const { holder } = renamePythonModule('CODE = f"import {name}, a_b; a_b.folder = {folder!r}; a_b.main()"\n');
    assert.equal(holder, 'CODE = f"import {name}, aB; aB.folder = {folder!r}; aB.main()"\n');
});

test("test_triple_quoted_code_string_gets_the_new_module_name", () => {
    const { holder } = renamePythonModule('CODE = """\nimport a_b\na_b.main()\n"""\n');
    assert.equal(holder, 'CODE = """\nimport aB\naB.main()\n"""\n');
});

test("test_from_import_in_a_string_gets_the_new_module_name", () => {
    const { holder } = renamePythonModule('CODE = "from a_b import main"\n');
    assert.equal(holder, 'CODE = "from aB import main"\n');
});

test("test_plain_text_and_comments_get_the_new_name", () => {
    const { holder } = renamePythonModule('# a_b does it\nTEXT = "run a_b first"\n');
    assert.equal(holder, '# aB does it\nTEXT = "run aB first"\n');
});

test("test_longer_name_is_left_alone", () => {
    const { holder } = renamePythonModule("a_b_extra = 1\ntest_a_b = 2\n");
    assert.equal(holder, "a_b_extra = 1\ntest_a_b = 2\n");
});

test("test_each_changed_line_is_reported", (context) => {
    const reportedLines: string[] = [];
    context.mock.method(console, "error", reportedLines.push.bind(reportedLines));
    renamePythonModule("x = 1\nimport a_b\n# a_b\n");
    assert.deepEqual(reportedLines, ["renamed: holder.py:2: import aB", "renamed: holder.py:3: # aB"]);
});

test("test_a_file_with_no_match_is_not_written", () => {
    const repo = createRepo({ "a_b.py": "A = 1\n", "holder.py": "B = 2\n" });
    const holderPath = join(repo, "holder.py");
    utimesSync(holderPath, 1000, 1000);
    applyRenames(repo, new Map([[join(repo, "a_b.py"), join(repo, "aB.py")]]));
    assert.equal(statSync(holderPath).mtimeMs, 1000000);
});

test("test_renamed_code_string_runs_in_a_subprocess", () => {
    const { repo } = renamePythonModule('import subprocess, sys\nsubprocess.run([sys.executable, "-B", "-c", "import a_b; a_b.main()"], check=True)\n');
    const run = spawnSync("python3", ["-B", "holder.py"], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
});

test("test_line_ends_and_a_missing_last_line_end_stay", () => {
    const repo = createRenamedRepo({ "a_b.py": "A = 1\n", "holder.py": "import a_b\r\nx = a_b" }, { "a_b.py": "aB.py" });
    assert.equal(readFileSync(join(repo, "holder.py"), "utf8"), "import aB\r\nx = aB");
});

test("test_typescript_import_paths_and_mock_strings_get_the_new_name", () => {
    const holderText = 'import { x } from "./a_b";\nimport { y } from "./a_b.ts";\njest.mock("./a_b");\n';
    const repo = createRenamedRepo({ "a_b.ts": "export const x = 1;\n", "holder.ts": holderText }, { "a_b.ts": "aB.ts" });
    assert.equal(readRepoFile(repo, "holder.ts"), 'import { x } from "./aB";\nimport { y } from "./aB.ts";\njest.mock("./aB");\n');
});

test("test_a_longer_dashed_name_is_left_alone", () => {
    const holderText = 'import "./my-a-b";\nimport "./a-b-c.ts";\nconst names = ["a-b", "a-b.ts"];\n';
    const repo = createRenamedRepo({ "a-b.ts": "export const x = 1;\n", "holder.ts": holderText }, { "a-b.ts": "aB.ts" });
    assert.equal(readRepoFile(repo, "holder.ts"), 'import "./my-a-b";\nimport "./a-b-c.ts";\nconst names = ["aB", "aB.ts"];\n');
});

test("test_a_folder_part_of_a_path_is_not_changed", () => {
    const holderText = 'import "./a-b/c";\nimport "./a-b";\n';
    const repo = createRenamedRepo({ "a-b.ts": "export const x = 1;\n", "holder.ts": holderText }, { "a-b.ts": "aB.ts" });
    assert.equal(readRepoFile(repo, "holder.ts"), 'import "./a-b/c";\nimport "./aB";\n');
});

test("test_the_longer_of_two_old_stems_wins", () => {
    const files = { "a_b.py": "A = 1\n", "a_b.c_d.ts": "export const x = 1;\n", "holder.sh": "cat a_b.c_d a_b\n" };
    const repo = createRenamedRepo(files, { "a_b.py": "aB.py", "a_b.c_d.ts": "aBCd.ts" });
    assert.equal(readRepoFile(repo, "holder.sh"), "cat aBCd aB\n");
});

test("test_a_stem_of_a_second_file_in_another_folder_is_replaced_too", () => {
    // User decision A: replace anyway. The tests after the job catch a broken import of the other file.
    const repo = createRenamedRepo({ "a/a_b.py": "A = 1\n", "b/a_b.py": "B = 2\n", "holder.py": "import b.a_b\n" }, { "a/a_b.py": "a/aB.py" });
    assert.equal(readRepoFile(repo, "holder.py"), "import b.aB\n");
});

test("test_two_new_names_for_one_old_stem_are_refused", () => {
    const repo = createRepo({ "a_b.py": "A = 1\n", "a_b.ts": "export const x = 1;\n" });
    const renames = new Map([[join(repo, "a_b.py"), join(repo, "aB.py")], [join(repo, "a_b.ts"), join(repo, "abValue.ts")]]);
    assert.throws(applyRenames.bind(null, repo, renames), /two new names/);
    assert.equal(readRepoFile(repo, "a_b.py"), "A = 1\n");
});

test("test_a_stem_with_regex_characters_is_read_as_text", () => {
    const repo = createRenamedRepo({ "a+b.ts": "export const x = 1;\n", "holder.ts": 'import "./a+b";\nconst aab = 1;\n' }, { "a+b.ts": "aPlusB.ts" });
    assert.equal(readRepoFile(repo, "holder.ts"), 'import "./aPlusB";\nconst aab = 1;\n');
});

test("test_a_case_only_rename_keeps_the_class_name_and_the_tag", () => {
    const { holder } = renameUserCard('import { UserCard } from "./UserCard";\nconst card = <UserCard/>;\n');
    assert.equal(holder, 'import { UserCard } from "./userCard";\nconst card = <UserCard/>;\n');
});

test("test_a_case_only_rename_changes_a_string_and_a_template_string_but_no_comment", () => {
    const { holder } = renameUserCard('// UserCard\nconst file = "UserCard.tsx";\nconst text = `see ${"x"} UserCard`;\n');
    assert.equal(holder, '// UserCard\nconst file = "userCard.tsx";\nconst text = `see ${"x"} userCard`;\n');
});

test("test_a_case_only_rename_of_a_python_module_changes_the_import_and_its_uses", () => {
    const repo = createRenamedRepo({ "UserCard.py": "def show():\n    pass\n", "holder.py": "import UserCard\nUserCard.show()\n" }, { "UserCard.py": "userCard.py" });
    assert.equal(readRepoFile(repo, "holder.py"), "import userCard\nuserCard.show()\n");
});

test("test_a_name_with_a_dollar_sign_before_the_stem_is_left_alone", () => {
    const repo = createRenamedRepo({ "a_b.ts": "export const x = 1;\n", "holder.ts": "const $a_b = 1;\n" }, { "a_b.ts": "aB.ts" });
    assert.equal(readRepoFile(repo, "holder.ts"), "const $a_b = 1;\n");
});
