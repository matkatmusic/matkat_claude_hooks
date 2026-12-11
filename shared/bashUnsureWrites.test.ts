import { test } from "node:test";
import { assertWrittenFiles } from "./debtFilesTestHelpers.ts";

test("test_unsure_awk_print_to_a_file_counts_every_path", () => assertWrittenFiles("awk '{print > \"out\"}' a.ts", ["a.ts"]));
test("test_awk_compare_writes_nothing", () => assertWrittenFiles("awk '$1 > 5' a.ts", []));
test("test_unsure_variable_redirect_target_counts_every_path", () => assertWrittenFiles("bun a.ts > \"$file\"", ["a.ts"]));
test("test_unsure_variable_in_place_target_counts_every_path", () => assertWrittenFiles("for f in a.ts b.ts; do sd x y \"$f\"; done", ["a.ts", "b.ts"]));
test("test_a_line_end_sign_in_a_sed_script_is_no_variable", () => assertWrittenFiles("cat a.ts; sed -i 's/;$//' b.ts", ["b.ts"]));
test("test_unsure_find_exec_in_place_counts_every_path", () => assertWrittenFiles("find . -name a.ts -exec sed -i '' s/x/y/ {} \\;", ["a.ts"]));
test("test_find_exec_that_only_reads_writes_nothing", () => assertWrittenFiles("find . -name a.ts -exec cat {} \\;", []));
test("test_unsure_xargs_in_place_counts_every_path", () => assertWrittenFiles("echo a.ts | xargs sd old new", ["a.ts"]));
// git -C is read exactly now: bashFolders.test.ts
// test("test_unsure_git_with_a_folder_flag_counts_every_path",() => assertWrittenFiles("git -C . checkout a.ts", ["a.ts"]));
test("test_unsure_git_apply_counts_every_path", () => assertWrittenFiles("git apply a.ts", ["a.ts"]));
test("test_unsure_git_apply_with_a_folder_flag_counts_every_path", () => assertWrittenFiles("cat a.ts; git -C . apply p.patch", ["a.ts"]));
test("test_unsure_git_stash_pop_counts_every_path", () => assertWrittenFiles("cat a.ts; git stash pop", ["a.ts"]));
test("test_unsure_git_reset_hard_counts_every_path", () => assertWrittenFiles("cat a.ts; git reset --hard", ["a.ts"]));
test("test_unsure_git_mv_to_a_folder_counts_every_path", () => assertWrittenFiles("git mv a.ts dir/", ["a.ts"]));
test("test_unsure_cp_to_a_folder_with_a_slash_counts_every_path", () => assertWrittenFiles("cp a.ts dir/", ["a.ts"]));
test("test_unsure_cp_to_a_folder_without_a_slash_counts_every_path", () => assertWrittenFiles("cp a.ts dir", ["a.ts"]));
test("test_unsure_perl_in_place_counts_every_path", () => assertWrittenFiles("perl -pi -e s/x/y/ a.ts", ["a.ts"]));
test("test_unsure_python_inline_code_counts_every_path", () => assertWrittenFiles("python3 -c 'print(1)' a.ts", ["a.ts"]));
test("test_unsure_curl_output_counts_every_path", () => assertWrittenFiles("curl -o a.ts url", ["a.ts"]));
test("test_unsure_output_flag_counts_every_path", () => assertWrittenFiles("bun build b.ts -o out.js", ["b.ts"]));
test("test_grep_output_flag_writes_nothing", () => assertWrittenFiles("grep -o x a.ts", []));
test("test_the_shell_set_option_flag_writes_nothing", () => assertWrittenFiles("set -o pipefail; cat a.ts", []));
