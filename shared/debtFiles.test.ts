#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findBashWrittenDebtCheckedPaths, filterUniqueDebtCheckedFiles } from "./debtFiles.ts";
import { createFixture } from "./debtFilesTestHelpers.ts";

test("findBashWrittenDebtCheckedPaths returns nothing when the command does not look like a write", (testContext) => {
    const { cwd } = createFixture(testContext);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("cat a.ts", cwd), []);
});

test("findBashWrittenDebtCheckedPaths returns nothing when a write command names no checked path", (testContext) => {
    const { cwd } = createFixture(testContext);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > out.txt", cwd), []);
});

test("findBashWrittenDebtCheckedPaths resolves an existing relative .ts path against cwd", (testContext) => {
    const { cwd } = createFixture(testContext);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > a.ts", cwd), [join(cwd, "a.ts")]);
});

test("findBashWrittenDebtCheckedPaths returns an existing .css path named in a write command", (testContext) => {
    const { cwd } = createFixture(testContext);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > a.css", cwd), [join(cwd, "a.css")]);
});

test("findBashWrittenDebtCheckedPaths returns an existing .html path named in a write command", (testContext) => {
    const { cwd } = createFixture(testContext);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > a.html", cwd), [join(cwd, "a.html")]);
});

test("findBashWrittenDebtCheckedPaths skips a .ts path that does not exist", (testContext) => {
    const { cwd } = createFixture(testContext);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > missing.ts", cwd), []);
});

test("findBashWrittenDebtCheckedPaths returns every existing .ts path in order", (testContext) => {
    const { cwd } = createFixture(testContext);
    // assert.deepEqual(findBashWrittenDebtCheckedPaths("cp a.ts b.ts", cwd), [join(cwd, "a.ts"), join(cwd, "b.ts")]);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("tee a.ts b.ts", cwd), [join(cwd, "a.ts"), join(cwd, "b.ts")]);
});

test("findBashWrittenDebtCheckedPaths expands a leading tilde to HOME", (testContext) => {
    const { home, cwd } = createFixture(testContext);
    // assert.deepEqual(findBashWrittenDebtCheckedPaths("cp a.ts ~/h.ts", cwd), [join(cwd, "a.ts"), join(home, "h.ts")]);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("cp a.ts ~/h.ts", cwd), [join(home, "h.ts")]);
});

test("findBashWrittenDebtCheckedPaths expands a leading $HOME to HOME", (testContext) => {
    const { home, cwd } = createFixture(testContext);
    // assert.deepEqual(findBashWrittenDebtCheckedPaths("mv a.ts $HOME/h.ts", cwd), [join(cwd, "a.ts"), join(home, "h.ts")]);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("mv a.ts $HOME/h.ts", cwd), [join(home, "h.ts")]);
});

test("test_findBashWrittenDebtCheckedPaths_reads_HOME_at_call_time", (testContext) => {
    const { cwd } = createFixture(testContext);
    const laterHome = mkdtempSync(`${tmpdir()}/debt-files-later-home-`);
    writeFileSync(join(laterHome, "h.ts"), "");
    process.env.HOME = laterHome;
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > ~/h.ts", cwd), [join(laterHome, "h.ts")]);
});

test("findBashWrittenDebtCheckedPaths keeps an absolute path as given", (testContext) => {
    const { cwd } = createFixture(testContext);
    assert.deepEqual(findBashWrittenDebtCheckedPaths(`echo hi > ${join(cwd, "a.ts")}`, "/"), [join(cwd, "a.ts")]);
});

test("filterUniqueDebtCheckedFiles keeps .ts files and drops duplicates in first-seen order", () => {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/b.ts", "/x/a.ts", "/x/b.ts"]), ["/x/b.ts", "/x/a.ts"]);
});

test("filterUniqueDebtCheckedFiles keeps .html and .css files", () => {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/a.html", "/x/a.css"]), ["/x/a.html", "/x/a.css"]);
});

test("test_filterUniqueDebtCheckedFiles_keeps_test_ts_files", () => {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/a.test.ts", "/x/a.ts"]), ["/x/a.test.ts", "/x/a.ts"]);
});

test("test_filterUniqueDebtCheckedFiles_keeps_spec_ts_files", () => {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/a.spec.ts", "/x/a.ts"]), ["/x/a.spec.ts", "/x/a.ts"]);
});

test("filterUniqueDebtCheckedFiles drops files that are not .ts, .html or .css", () => {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/a.js", "/x/a.tsx", "/x/a.md", "/x/a.ts"]), ["/x/a.ts"]);
});

test("filterUniqueDebtCheckedFiles returns an empty list for an empty list", () => {
    assert.deepEqual(filterUniqueDebtCheckedFiles([]), []);
});
