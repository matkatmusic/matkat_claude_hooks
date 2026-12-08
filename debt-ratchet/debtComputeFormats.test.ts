#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, readFileSync, symlinkSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { getArrayDebtDir, getStylisticEslintConfig, setUpRepo, writeTranscript, executeHook } from "./debtRatchetTestHelpers.ts";

function listCleanPageHead(): string[] {
    return ["<!DOCTYPE html>", '<html lang="en">', "<head>", '  <meta charset="utf-8">', "  <title>Test</title>"];
}

function listCleanPageTail(): string[] {
    return ["</head>", "<body>", "  <h1>Hi</h1>", "</body>", "</html>"];
}

function createCommittedStylisticRepo(): string {
    const dir = mkdtempSync(`${tmpdir()}/debt-ratchet-stylistic-`);
    spawnSync("git", ["init"], { cwd: dir });
    spawnSync("git", ["config", "user.email", "test@test.com"], { cwd: dir });
    spawnSync("git", ["config", "user.name", "test"], { cwd: dir });
    symlinkSync(`${resolve(import.meta.dirname, "..")}/node_modules`, `${dir}/node_modules`);
    writeFileSync(`${dir}/eslint.config.js`, getStylisticEslintConfig());
    writeFileSync(`${dir}/subject.ts`, "export function computeValue(x) {\n  if (x > 0) {\n    return 1;\n  }\n  else {\n    return 2;\n  }\n}\n");
    writeFileSync(`${dir}/subject.test.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    spawnSync("git", ["add", "-A"], { cwd: dir });
    spawnSync("git", ["commit", "-m", "initial"], { cwd: dir });
    return dir;
}

function writeCuddledSubject(dir: string): void {
    writeFileSync(`${dir}/subject.ts`, "export function computeValue(x) {\n  if (x > 0) {\n    return 1;\n  } else {\n    return 2;\n  }\n}\n");
}

function executeHookForSubject(dir: string, sessionId: string): string {
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-transcript-`);
    const transcript_path = writeTranscript(transcriptDir, `${dir}/subject.ts`);
    return executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
}

function test_apply_eslint_fix_to_cuddled_brace_debt_and_announce_the_reformat(): void {
    const dir = createCommittedStylisticRepo();
    writeCuddledSubject(dir);
    const sessionId = randomUUID();
    const ledgerPath = `${getArrayDebtDir()}/${sessionId}.json`;
    const output = executeHookForSubject(dir, sessionId);
    assert.match(output, /"additionalContext"/);
    assert.match(output, /This hook reformatted these files to the house layout/);
    assert.match(output, /subject\.ts/);
    const fixedOnDisk = readFileSync(`${dir}/subject.ts`, "utf8");
    assert.match(fixedOnDisk, /\}\s*\n\s*else\s*\{/);
    assert.equal(existsSync(ledgerPath), false);
    rmSync(ledgerPath, { force: true });
}

async function test_find_one_important_flag_in_css_file_without_missingTest(): Promise<void> {
    const { computeDebt } = await import("./debtCompute.ts");
    // Steps: a repo has a .css file whose line 2 has one !important.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    writeFileSync(`${repo}/style.css`, "a {\n  color: red !important;\n}\n");
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add css"], { cwd: repo });
    // Compute debt: current is 1, lines holds line 2, missingTest is false.
    const debt = computeDebt(`${repo}/style.css`);
    assert.equal(debt?.current, 1);
    assert.deepEqual(debt?.lines, [2]);
    assert.equal(debt?.missingTest, false);
}

async function test_find_inline_style_and_script_flags_in_clean_html_page(): Promise<void> {
    const { computeDebt } = await import("./debtCompute.ts");
    // Steps: a repo page head has an inline style on line 6, an inline script on line 7.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    const pageLines = [...listCleanPageHead(), "  <style>body { margin: 0; }</style>", "  <script>const a = 1;</script>", ...listCleanPageTail()];
    writeFileSync(`${repo}/page.html`, `${pageLines.join("\n")}\n`);
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add html"], { cwd: repo });
    // Compute debt: both blocks are flagged and missingTest is false.
    const debt = computeDebt(`${repo}/page.html`);
    assert.deepEqual(debt?.lines, [6, 7]);
    assert.equal(debt?.current, 2);
    assert.equal(debt?.missingTest, false);
}

async function test_find_no_debt_in_html_page_with_external_script_and_style(): Promise<void> {
    const { computeDebt } = await import("./debtCompute.ts");
    // Steps: a repo has a complete page that loads its code and style from separate files.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    const pageLines = [...listCleanPageHead(), '  <link rel="stylesheet" href="page.css">', '  <script src="page.js"></script>', ...listCleanPageTail()];
    writeFileSync(`${repo}/page.html`, `${pageLines.join("\n")}\n`);
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add html"], { cwd: repo });
    // Compute debt: current is 0 and missingTest is false.
    const debt = computeDebt(`${repo}/page.html`);
    assert.deepEqual(debt?.lines, []);
    assert.equal(debt?.current, 0);
    assert.equal(debt?.missingTest, false);
}

async function test_find_flag_on_html_element_nested_deeper_than_8_levels(): Promise<void> {
    const { computeDebt } = await import("./debtCompute.ts");
    // Steps: a repo page has 7 nested divs in body, so the 7th div is at depth 9.
    const repo = setUpRepo("export function getValue(): number {\n  return 1;\n}\n");
    const divOpens = "<div>".repeat(7);
    const divCloses = "</div>".repeat(7);
    const pageLines = [...listCleanPageHead(), "</head>", "<body>", "<h1>Hi</h1>", `${divOpens}${divCloses}`, "</body>", "</html>"];
    writeFileSync(`${repo}/page.html`, `${pageLines.join("\n")}\n`);
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add html"], { cwd: repo });
    // Compute debt: exactly one flag, on the line that holds the divs.
    const debt = computeDebt(`${repo}/page.html`);
    assert.deepEqual(debt?.lines, [listCleanPageHead().length + 4]);
    assert.equal(debt?.current, 1);
}

function main(): void {
    test("eslint --fix runs: fixable brace-style debt is fixed in place, and the reformat is announced", test_apply_eslint_fix_to_cuddled_brace_debt_and_announce_the_reformat);
    test("a .css file with one !important is flagged on that line and never flagged missingTest", test_find_one_important_flag_in_css_file_without_missingTest);
    test("a clean .html page with an inline <style> and an inline <script> is flagged once for each", test_find_inline_style_and_script_flags_in_clean_html_page);
    test("a clean .html page that only uses <script src> and <link rel=stylesheet> has no debt", test_find_no_debt_in_html_page_with_external_script_and_style);
    test("an .html element nested deeper than 8 levels is flagged", test_find_flag_on_html_element_nested_deeper_than_8_levels);
}

if (import.meta.main) {
    main();
}
