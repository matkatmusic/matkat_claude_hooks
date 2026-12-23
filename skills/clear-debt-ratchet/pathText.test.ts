// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { existsSync } from "node:fs";
// import { createRepo, getSourceText, readRepoFile, renameTexts } from "./renameDebtTestHelper.ts";
import { createRepo, readRepoFile, renameTexts } from "./renameDebtTestHelper.ts";
import { assertTextGetsTheNewFileName } from "./pathTextTestHelpers.ts";
import { formatPathText } from "./pathText.ts";

test("test_a_written_python_path_follows_the_rename", () => {
    // run.sh says 'python scripts/foo_bar.py'
    const text = "python scripts/foo_bar.py\n";
    const repo = createRepo({ "run.sh": text, "scripts/foo_bar.py": "" });
    const renames = new Map([[`${repo}/scripts/foo_bar.py`, `${repo}/scripts/fooBar.py`]]);
    // formatPathText gives scripts/fooBar.py
    const newText = formatPathText(`${repo}/run.sh`, repo, text, renames, new Map([["foo_bar.py", "fooBar.py"]]));
    assert.equal(newText, "python scripts/fooBar.py\n");
});

// Each text has the old names a-b. and c-d. The new text has aB. and cD.
test("test_bunfig_toml_preload_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("bunfig.toml", `[test]\npreload = ["./a-b.ts"]\n`);
});
test("test_package_json_script_path_from_the_repo_top_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("package.json", `{ "scripts": { "test": "bun tests/c-d.ts" } }\n`);
});
test("test_other_json_file_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("config/settings.json", `{ "entry": "../a-b.ts" }\n`);
});
test("test_mock_module_path_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.test.ts", `mock.module("./a-b.ts", () => ({}));\n`);
});
test("test_new_url_path_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.ts", `const url = new URL("./a-b.ts", import.meta.url);\n`);
});
test("test_name_with_no_folder_in_a_string_list_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.ts", `const names = ["a-b.ts", "other.ts"];\n`);
});
test("test_import_text_inside_a_template_string_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.ts", "const text = `import { x } from \"./a-b.ts\";`;\n");
});
test("test_import_in_a_spec_file_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.spec.ts", `import "./a-b.ts";\n`);
});
test("test_shell_script_path_from_the_repo_top_gets_the_new_file_name", () => {
    // assertTextGetsTheNewFileName("scripts/go.sh", `bun tests/c-d.ts\n`);
    assertTextGetsTheNewFileName("scripts/go.sh", "bun tests/c-d.ts\n");
});
test("test_path_to_the_parent_folder_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("sub/user.ts", `const path = "../a-b.ts";\n`);
});
test("test_dot_path_from_the_repo_top_in_a_nested_file_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("sub/user.ts", `const args = ["./tests/c-d.ts"];\n`);
});
test("test_js_ending_for_a_ts_file_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.ts", `mock.module("./a-b.js");\n`);
});
test("test_html_script_tag_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("page.html", `<script src="./a-b.ts"></script>\n`);
});
test("test_code_after_a_regex_with_two_slashes_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.ts", `const pattern = /https?:\\/\\//; const path = "./a-b.ts";\n`);
});
test("test_code_after_two_slashes_in_a_template_string_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.ts", "const text = `http://x ${1} ./a-b.ts`;\n");
});
test("test_code_after_two_slashes_after_a_template_expression_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.ts", "const text = `${1} http://x`; const path = \"./a-b.ts\";\n");
});
test("test_name_inside_a_template_string_after_a_template_expression_gets_the_new_file_name", () => {
    assertTextGetsTheNewFileName("user.ts", "const text = `${1} http://x ./a-b.ts`;\n");
});

// Off: user decision "whole-word replace, strings included" changes a bare name in code. New: test_a_longer_dashed_name_is_left_alone (renameWholeWord.test.ts).
// test("test_a_name_with_no_file_ending_or_a_longer_name_is_not_changed", () => {
//     const text = `const names = ["a-b", "my-a-b.ts", "./my-a-b.ts"];\n`;
//     const { repo } = renameTexts({ "user.ts": text, "page.html": `<div class="a-b"></div>\n` });
//     assert.equal(readRepoFile(repo, "user.ts"), text);
//     assert.equal(readRepoFile(repo, "page.html"), `<div class="a-b"></div>\n`);
// });

test("test_a_name_with_no_file_ending_in_a_page_is_not_changed", () => {
    const { repo } = renameTexts({ "page.html": `<div class="a-b"></div>\n` });
    assert.equal(readRepoFile(repo, "page.html"), `<div class="a-b"></div>\n`);
});

// Off: user decision "a same stem in two folders is replaced anyway". New: test_a_stem_of_a_second_file_in_another_folder_is_replaced_too (renameWholeWord.test.ts).
// test("test_a_path_to_a_file_of_the_same_name_that_is_not_renamed_stays", () => {
//     const text = `mock.module("./vendor/a-b.ts");\nconst path = "./a-b.ts";\n`;
//     const { repo } = renameTexts({ ".gitignore": "vendor/\n", "vendor/a-b.ts": getSourceText(), "user.ts": text });
//     assert.equal(readRepoFile(repo, "user.ts"), `mock.module("./vendor/a-b.ts");\nconst path = "./aB.ts";\n`);
//     assert.equal(existsSync(`${repo}/vendor/a-b.ts`), true);
// });

// Off: same user decision and same new test as above.
// test("test_a_dot_path_that_names_a_file_next_to_the_holder_is_not_changed_by_the_repo_top_fallback", () => {
//     const text = `import "./a-b.ts";\nconst path = "./a-b.ts";\n`;
//     const { repo } = renameTexts({ ".gitignore": "sub/a-b.ts\n", "sub/a-b.ts": getSourceText(), "sub/user.ts": text });
//     assert.equal(readRepoFile(repo, "sub/user.ts"), text);
// });
