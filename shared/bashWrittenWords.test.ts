import { test } from "node:test";
import { assertWrittenFiles } from "./debtFilesTestHelpers.ts";

test("test_stderr_to_dev_null_writes_nothing", () => assertWrittenFiles("bun a.ts 2>/dev/null", []));
test("test_all_output_to_dev_null_writes_nothing", () => assertWrittenFiles("bun a.ts &>/dev/null", []));
test("test_an_append_to_dev_null_writes_nothing", () => assertWrittenFiles("bun a.ts >> /dev/null", []));
test("test_a_clobber_to_dev_null_writes_nothing", () => assertWrittenFiles("bun a.ts >| /dev/null", []));
test("test_an_ampersand_last_redirect_to_dev_null_writes_nothing", () => assertWrittenFiles("bun a.ts >&/dev/null", []));
test("test_dev_stderr_writes_nothing", () => assertWrittenFiles("bun a.ts > /dev/stderr", []));
test("test_dev_stdout_writes_nothing", () => assertWrittenFiles("bun a.ts > /dev/stdout", []));
test("test_a_quoted_dev_null_writes_nothing", () => assertWrittenFiles("bun a.ts > \"/dev/null\"", []));
test("test_unsure_bash_c_text_with_a_write_counts_every_path", () => assertWrittenFiles("bash -c 'cp a.ts b.ts'", ["a.ts", "b.ts"]));
test("test_unsure_sh_c_text_with_a_write_counts_every_path", () => assertWrittenFiles("sh -c 'echo > a.ts'", ["a.ts"]));
test("test_sh_c_text_without_a_write_writes_nothing", () => assertWrittenFiles("bash -c 'bun a.ts 2>&1'", []));
// test("test_unsure_write_after_cd_counts_every_path", () => assertWrittenFiles("cd . && cp a.ts b.ts", ["a.ts", "b.ts"]));
test("test_a_copy_after_a_literal_cd_writes_only_its_target", () => assertWrittenFiles("cd . && cp a.ts b.ts", ["b.ts"]));
test("test_cd_without_a_write_writes_nothing", () => assertWrittenFiles("cd . && bun a.ts > /dev/null", []));
test("test_a_wrapper_word_before_the_command_is_skipped", () => assertWrittenFiles("cd . && rtk git checkout a.ts", ["a.ts"]));
