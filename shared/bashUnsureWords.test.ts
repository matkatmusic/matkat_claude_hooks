import { test } from "node:test";
import { assertWrittenFiles } from "./debtFilesTestHelpers.ts";

test("test_an_unsure_folder_finds_a_file_in_the_cd_folder", () => assertWrittenFiles("cd dir || exit 1; echo > only.ts", ["dir/only.ts"]));
test("test_a_cd_that_may_not_run_counts_both_files", () => assertWrittenFiles("false && cd dir; echo > a.ts", ["a.ts", "dir/a.ts"]));
test("test_a_conditional_cd_is_unsure_on_the_next_line", () => assertWrittenFiles("[ -d dir ] && cd dir\necho > a.ts", ["a.ts", "dir/a.ts"]));
test("test_a_conditional_cd_is_exact_in_its_chain", () => assertWrittenFiles("true &&\ncd dir && (ls) &&\necho > a.ts", ["dir/a.ts"]));
test("test_a_cd_after_a_subshell_and_is_conditional", () => assertWrittenFiles("(false) && cd dir; echo > a.ts", ["a.ts", "dir/a.ts"]));
test("test_a_loop_does_not_end_a_conditional_chain", () => assertWrittenFiles("true && cd dir && for f in x; do echo > a.ts; done", ["dir/a.ts"]));
test("test_a_subshell_does_not_end_a_conditional_chain", () => assertWrittenFiles("true && cd dir && (ls; echo > a.ts)", ["dir/a.ts"]));
test("test_each_named_folder_is_a_candidate", () =>assertWrittenFiles("cd dir || cd other; echo > a.ts", ["a.ts", "dir/a.ts", "other/a.ts"]));
test("test_a_named_folder_is_also_read_from_the_folder_before", () => assertWrittenFiles("cd dir || true; cd sub && echo > a.ts", ["a.ts", "dir/a.ts", "dir/sub/a.ts"]));
test("test_builtin_cd_is_read_like_cd", () => assertWrittenFiles("builtin cd dir && echo > a.ts", ["dir/a.ts"]));
test("test_command_cd_is_read_like_cd", () => assertWrittenFiles("command cd dir && echo > a.ts", ["dir/a.ts"]));
test("test_a_cd_inside_bash_c_is_one_more_folder_under_the_cd_folder", () => assertWrittenFiles("cd dir && bash -c 'cd sub && echo > a.ts'", ["dir/a.ts", "dir/sub/a.ts"]));
test("test_a_heredoc_path_after_a_literal_cd_does_not_count", () => assertWrittenFiles("cd dir && git apply <<'EOF'\n+++ b.ts\nEOF", []));
