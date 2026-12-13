// Which Python paths the debt checks admit.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { filterUniqueDebtCheckedFiles, findBashWrittenDebtCheckedPaths } from "./debtFiles.ts";

test("test_python_file_is_debt_checked", () => {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/r/a.py"]), ["/r/a.py"]);
});

test("test_python_path_written_by_bash_is_found", () => {
    // a temp folder has a.py
    const folder = mkdtempSync(`${tmpdir()}/debt-files-python-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo x > a.py", folder), [join(folder, "a.py")]);
});

test("test_ruff_format_counts_as_a_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("ruff format a.py", folder), [join(folder, "a.py")]);
});

test("test_ruff_format_that_only_checks_is_no_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("ruff format --check a.py", folder), []);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("ruff format --diff a.py", folder), []);
});

test("test_ruff_check_with_fix_counts_as_a_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("ruff check --fix a.py", folder), [join(folder, "a.py")]);
});

test("test_ruff_check_without_fix_is_no_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("ruff check a.py", folder), []);
});

test("test_uv_run_ruff_format_counts_as_a_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("uv run ruff format a.py", folder), [join(folder, "a.py")]);
});

test("test_uv_run_ruff_check_with_fix_counts_as_a_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("uv run ruff check --fix a.py", folder), [join(folder, "a.py")]);
});

test("test_uvx_ruff_format_counts_as_a_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("uvx ruff format a.py", folder), [join(folder, "a.py")]);
});

test("test_uvx_ruff_check_with_fix_counts_as_a_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("uvx ruff check --fix a.py", folder), [join(folder, "a.py")]);
});

test("test_python_module_ruff_counts_as_a_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("python -m ruff format a.py", folder), [join(folder, "a.py")]);
});

test("test_python3_module_ruff_counts_as_a_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("python3 -m ruff check --fix a.py", folder), [join(folder, "a.py")]);
});

test("test_ruff_check_with_fix_only_counts_as_a_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("ruff check --fix-only a.py", folder), [join(folder, "a.py")]);
});

test("test_ruff_check_fix_that_only_shows_a_diff_is_no_write", () => {
    const folder = mkdtempSync(`${tmpdir()}/debt-files-ruff-`);
    writeFileSync(join(folder, "a.py"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("ruff check --fix --diff a.py", folder), []);
});

test("test_compiled_python_path_is_not_found", () => {
    // the folder has a.pyc only, and the command writes it
    const folder = mkdtempSync(`${tmpdir()}/debt-files-compiled-`);
    writeFileSync(join(folder, "a.pyc"), "");
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo x > a.pyc", folder), []);
});
