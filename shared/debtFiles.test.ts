#!/usr/bin/env bun
import { afterEach, test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findBashWrittenDebtCheckedPaths, filterUniqueDebtCheckedFiles } from "./debtFiles.ts";

// Makes a HOME folder with h.ts and a work folder with a.css, a.html, a.ts, b.ts.
function createFixture(): { home: string; cwd: string } {
    const home = mkdtempSync(`${tmpdir()}/debt-files-home-`);
    process.env.HOME = home;
    const cwd = mkdtempSync(`${tmpdir()}/debt-files-cwd-`);
    for (const fileName of ["a.css", "a.html", "a.ts", "b.ts"])
        writeFileSync(join(cwd, fileName), "");
    writeFileSync(join(home, "h.ts"), "");
    return { home, cwd };
}

function assertFindReturnsNothingWhenTheCommandDoesNotLookLikeAWrite(): void {
    const { cwd } = createFixture();
    assert.deepEqual(findBashWrittenDebtCheckedPaths("cat a.ts", cwd), []);
}

function assertFindReturnsNothingWhenAWriteCommandNamesNoCheckedPath(): void {
    const { cwd } = createFixture();
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > out.txt", cwd), []);
}

function assertFindResolvesAnExistingRelativeTsPathAgainstCwd(): void {
    const { cwd } = createFixture();
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > a.ts", cwd), [join(cwd, "a.ts")]);
}

function assertFindReturnsAnExistingCssPathNamedInAWriteCommand(): void {
    const { cwd } = createFixture();
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > a.css", cwd), [join(cwd, "a.css")]);
}

function assertFindReturnsAnExistingHtmlPathNamedInAWriteCommand(): void {
    const { cwd } = createFixture();
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > a.html", cwd), [join(cwd, "a.html")]);
}

function assertFindSkipsATsPathThatDoesNotExist(): void {
    const { cwd } = createFixture();
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > missing.ts", cwd), []);
}

function assertFindReturnsEveryExistingTsPathInOrder(): void {
    const { cwd } = createFixture();
    // assert.deepEqual(findBashWrittenDebtCheckedPaths("cp a.ts b.ts", cwd), [join(cwd, "a.ts"), join(cwd, "b.ts")]);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("tee a.ts b.ts", cwd), [join(cwd, "a.ts"), join(cwd, "b.ts")]);
}

function assertFindExpandsALeadingTildeToHome(): void {
    const { home, cwd } = createFixture();
    // assert.deepEqual(findBashWrittenDebtCheckedPaths("cp a.ts ~/h.ts", cwd), [join(cwd, "a.ts"), join(home, "h.ts")]);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("cp a.ts ~/h.ts", cwd), [join(home, "h.ts")]);
}

function assertFindExpandsALeadingDollarHomeToHome(): void {
    const { home, cwd } = createFixture();
    // assert.deepEqual(findBashWrittenDebtCheckedPaths("mv a.ts $HOME/h.ts", cwd), [join(cwd, "a.ts"), join(home, "h.ts")]);
    assert.deepEqual(findBashWrittenDebtCheckedPaths("mv a.ts $HOME/h.ts", cwd), [join(home, "h.ts")]);
}

function assertFindReadsHomeAtCallTime(): void {
    const { cwd } = createFixture();
    const laterHome = mkdtempSync(`${tmpdir()}/debt-files-later-home-`);
    writeFileSync(join(laterHome, "h.ts"), "");
    process.env.HOME = laterHome;
    assert.deepEqual(findBashWrittenDebtCheckedPaths("echo hi > ~/h.ts", cwd), [join(laterHome, "h.ts")]);
}

function assertFindKeepsAnAbsolutePathAsGiven(): void {
    const { cwd } = createFixture();
    assert.deepEqual(findBashWrittenDebtCheckedPaths(`echo hi > ${join(cwd, "a.ts")}`, "/"), [join(cwd, "a.ts")]);
}

function assertFilterKeepsTsFilesAndDropsDuplicatesInFirstSeenOrder(): void {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/b.ts", "/x/a.ts", "/x/b.ts"]), ["/x/b.ts", "/x/a.ts"]);
}

function assertFilterKeepsHtmlAndCssFiles(): void {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/a.html", "/x/a.css"]), ["/x/a.html", "/x/a.css"]);
}

function assertFilterKeepsTestTsFiles(): void {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/a.test.ts", "/x/a.ts"]), ["/x/a.test.ts", "/x/a.ts"]);
}

function assertFilterKeepsSpecTsFiles(): void {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/a.spec.ts", "/x/a.ts"]), ["/x/a.spec.ts", "/x/a.ts"]);
}

function assertFilterDropsFilesThatAreNotTsHtmlOrCss(): void {
    assert.deepEqual(filterUniqueDebtCheckedFiles(["/x/a.js", "/x/a.tsx", "/x/a.md", "/x/a.ts"]), ["/x/a.ts"]);
}

function assertFilterReturnsAnEmptyListForAnEmptyList(): void {
    assert.deepEqual(filterUniqueDebtCheckedFiles([]), []);
}

function registerFindPathTests(): void {
    test("findBashWrittenDebtCheckedPaths returns nothing when the command does not look like a write", assertFindReturnsNothingWhenTheCommandDoesNotLookLikeAWrite);
    test("findBashWrittenDebtCheckedPaths returns nothing when a write command names no checked path", assertFindReturnsNothingWhenAWriteCommandNamesNoCheckedPath);
    test("findBashWrittenDebtCheckedPaths resolves an existing relative .ts path against cwd", assertFindResolvesAnExistingRelativeTsPathAgainstCwd);
    test("findBashWrittenDebtCheckedPaths returns an existing .css path named in a write command", assertFindReturnsAnExistingCssPathNamedInAWriteCommand);
    test("findBashWrittenDebtCheckedPaths returns an existing .html path named in a write command", assertFindReturnsAnExistingHtmlPathNamedInAWriteCommand);
    test("findBashWrittenDebtCheckedPaths skips a .ts path that does not exist", assertFindSkipsATsPathThatDoesNotExist);
    test("findBashWrittenDebtCheckedPaths returns every existing .ts path in order", assertFindReturnsEveryExistingTsPathInOrder);
    test("findBashWrittenDebtCheckedPaths expands a leading tilde to HOME", assertFindExpandsALeadingTildeToHome);
    test("findBashWrittenDebtCheckedPaths expands a leading $HOME to HOME", assertFindExpandsALeadingDollarHomeToHome);
    test("test_findBashWrittenDebtCheckedPaths_reads_HOME_at_call_time", assertFindReadsHomeAtCallTime);
    test("findBashWrittenDebtCheckedPaths keeps an absolute path as given", assertFindKeepsAnAbsolutePathAsGiven);
}

function registerFilterFileTests(): void {
    test("filterUniqueDebtCheckedFiles keeps .ts files and drops duplicates in first-seen order", assertFilterKeepsTsFilesAndDropsDuplicatesInFirstSeenOrder);
    test("filterUniqueDebtCheckedFiles keeps .html and .css files", assertFilterKeepsHtmlAndCssFiles);
    test("test_filterUniqueDebtCheckedFiles_keeps_test_ts_files", assertFilterKeepsTestTsFiles);
    test("test_filterUniqueDebtCheckedFiles_keeps_spec_ts_files", assertFilterKeepsSpecTsFiles);
    test("filterUniqueDebtCheckedFiles drops files that are not .ts, .html or .css", assertFilterDropsFilesThatAreNotTsHtmlOrCss);
    test("filterUniqueDebtCheckedFiles returns an empty list for an empty list", assertFilterReturnsAnEmptyListForAnEmptyList);
}

// createFixture changes HOME, and a one-process test run shares HOME with the next test files.
function registerHomeRestore(): void {
    const homeBeforeTests = process.env.HOME;
    function resetHomeToValueBeforeTests(): void {
        if (homeBeforeTests === undefined)
            delete process.env.HOME;
        else
            process.env.HOME = homeBeforeTests;
    }
    afterEach(resetHomeToValueBeforeTests);
}

function main(): void {
    registerHomeRestore();
    registerFindPathTests();
    registerFilterFileTests();
}

if (import.meta.main) {
    main();
}
