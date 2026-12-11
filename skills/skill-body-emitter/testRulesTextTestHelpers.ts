// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

export function readSection(body: string, heading: string, nextHeading: string): string {
    return body.slice(body.indexOf(`\n${heading}\n`), body.indexOf(`\n${nextHeading}\n`));
}

export function extractPrintedLines(body: string): string {
    return body.split("```ts\nconst pluginRoot")[1]!.split("\n```")[0]!;
}

export function createPrintedTestFile(repo: string, printedLines: string, pathImports: string, lastLine: string): string {
    const testFile = join(repo, "printed.ts");
    writeFileSync(testFile, `import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { ${pathImports} } from "node:path";
const pluginRoot${printedLines}
${lastLine}
`);
    return testFile;
}

// Runs the printed test lines and returns the copy folder, as a path below the copy of the plugin.
export function executePrintedCopyFolder(body: string, repo: string, skillFolder: string): string {
    writeFileSync(join(skillFolder, "skillBodyEmitter.ts"), "process.stdout.write('ok');\n");
    const testFile = createPrintedTestFile(repo, extractPrintedLines(body), "join, relative", "process.stdout.write(relative(pluginRoot, skillFolder));");
    const result = spawnSync("bun", [testFile], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

export function assertRootNameAfterTheTestLines(body: string, presentName: string, absentName: string): void {
    const testRules = readSection(body, "## Test rules", "## Script rules");
    const afterTheLines = testRules.split("```ts\nconst pluginRoot")[1]!.split("\n```")[1]!;
    assert.ok(afterTheLines.includes(`\`\${${presentName}}\``), afterTheLines);
    assert.ok(!afterTheLines.includes(`\`\${${absentName}}\``), afterTheLines);
}
