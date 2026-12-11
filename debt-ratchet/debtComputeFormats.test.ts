import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { getArrayDebtDir, setUpRepo } from "./debtRatchetTestHelpers.ts";
import { listCleanPageHead, listCleanPageTail, createCommittedStylisticRepo, writeCuddledSubject, executeHookForSubject } from "./debtComputeFormatsTestHelpers.ts";

test("eslint --fix runs: the reformat of fixable brace-style debt is announced", () => {
    const dir = createCommittedStylisticRepo();
    writeCuddledSubject(dir);
    const output = executeHookForSubject(dir, randomUUID());
    assert.match(output, /"additionalContext"/);
    assert.match(output, /This hook reformatted these files to the house layout/);
    assert.match(output, /subject\.ts/);
});

test("eslint --fix runs: fixable brace-style debt is fixed in place and leaves no ledger", () => {
    const dir = createCommittedStylisticRepo();
    writeCuddledSubject(dir);
    const sessionId = randomUUID();
    const ledgerPath = `${getArrayDebtDir()}/${sessionId}.json`;
    executeHookForSubject(dir, sessionId);
    const fixedOnDisk = readFileSync(`${dir}/subject.ts`, "utf8");
    assert.match(fixedOnDisk, /\}\s*\n\s*else\s*\{/);
    assert.equal(existsSync(ledgerPath), false);
    rmSync(ledgerPath, { force: true });
});

test("a .css file with one !important is flagged on that line and never flagged missingTest", async () => {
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
});

test("a clean .html page with an inline <style> and an inline <script> is flagged once for each", async () => {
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
});

test("a clean .html page that only uses <script src> and <link rel=stylesheet> has no debt", async () => {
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
});

test("an .html element nested deeper than 8 levels is flagged", async () => {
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
});
