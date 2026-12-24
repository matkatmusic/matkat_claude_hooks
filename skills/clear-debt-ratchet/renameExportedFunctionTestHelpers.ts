// test-helpers
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";

export interface RenamedFixture {
    repo: string;
    run: SpawnSyncReturns<string>;
}

// A module that already uses two names: one as a value, one as an import.
export function getTakenNamesText(): string {
    return `import { readFileSync } from "node:fs";\n${getSourceText()}const readValue = readFileSync;\n`;
}

// a.ts declares getValue, b.ts imports it, c.ts has its own getValue.
function getFixtureFiles(): Record<string, string> {
    return {
        "a.ts": getSourceText(),
        "b.ts": `import { getValue } from "./a.ts";\nexport const total = getValue();\nconsole.log("getValue failed");\n`,
        "c.ts": getSourceText(),
        "d.ts": `import { getValue } from "./c.ts";\nexport const other = getValue();\n`,
        "e.ts": `import { getValue } from "./a.ts";\nexport const tools = { getValue };\nexport const used = tools.getValue();\n`,
        "f.js": "// getValue\n",
        "g.ts": getTakenNamesText(),
        "h.ts": "function getOther(): number {\n    return 2;\n}\nexport { getOther };\n",
        "i.ts": `export { getOther } from "./h.ts";\n`,
        "j.ts": `import { getOther } from "./i.ts";\nexport const sum = getOther();\n`,
    };
}

export function executeRenameProgram(repo: string, programArguments: string[]): SpawnSyncReturns<string> {
    const programPath = `${import.meta.dirname}/renameExportedFunction.ts`;
    return spawnSync("bun", [programPath, ...programArguments], { cwd: repo, encoding: "utf8" });
}

// One repo and one program run for each test.
export function listErrorLines(run: SpawnSyncReturns<string>): string[] {
    return run.stderr.trim().split("\n");
}

export function containsSourceListingLine(run: SpawnSyncReturns<string>): boolean {
    return /^\d+ \| /m.test(run.stderr);
}

export function createRenamedFixture(): RenamedFixture {
    const repo = createRepo(getFixtureFiles());
    const programPath = `${import.meta.dirname}/renameExportedFunction.ts`;
    const run = spawnSync("bun", [programPath, "a.ts", "getValue", "readValue"], { cwd: repo, encoding: "utf8" });
    return { repo, run };
}
