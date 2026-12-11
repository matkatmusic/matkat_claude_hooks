// test-helpers
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { strict as assert } from "node:assert";
import type { EslintMessage } from "./debtEslint.ts";
import type { DebtLog as ReportDebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";

interface DebtLogDetail {
    eslintLines: number[];
    eslintMessages: EslintMessage[];
    longCommentLines: number[];
}

interface DebtLog {
    files: Record<string, number>;
    details: Record<string, DebtLogDetail>;
    total: number;
    exportedFunctionsToRename: NonNullable<ReportDebtLog["exportedFunctionsToRename"]>;
}

class LedgerDirectory {
    private static instance: LedgerDirectory | undefined = undefined;
    public readonly path: string;

    private constructor() {
        this.path = mkdtempSync(`${tmpdir()}/debt-ratchet-ledgers-`);
    }

    public static getInstance(): LedgerDirectory {
        if (LedgerDirectory.instance === undefined)
            LedgerDirectory.instance = new LedgerDirectory();
        return LedgerDirectory.instance;
    }
}

export function getArrayDebtDir(): string {
    return LedgerDirectory.getInstance().path;
}

export function getDebtSettings(): Record<string, string> {
    return {
        CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR: getArrayDebtDir(),
        CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_MAX_AGE_MS: "604800000",
        CLAUDE_HOOKS_DEBT_RATCHET_MAX_FILE_LINES: "150",
        CLAUDE_HOOKS_DEBT_RATCHET_DEBT_TARGET: "0",
        CLAUDE_HOOKS_DEBT_RATCHET_FIX_BATCH_SIZE: "10",
        CLAUDE_HOOKS_DEBT_RATCHET_MIN_FILE_DEBT: "10",
    };
}

export function getDebtLimits(): { maxFileLines: number; debtTarget: number; fixBatchSize: number; minFileDebt: number } {
    return { maxFileLines: 150, debtTarget: 0, fixBatchSize: 10, minFileDebt: 10 };
}

export function getTenDebtSource(): string {
    return `function addOne(n: number): number {\n  return n + 1;\n}\nexport function getNums() {\n${"  [1].map(addOne);\n".repeat(10)}}\n`;
}

export function getEslintConfig(): string {
    return `
export default [
  {
    files: ['**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'CallExpression[callee.type="MemberExpression"][callee.property.name=/^(map|filter|reduce|forEach|flatMap|some|every|find|findIndex)$/]', message: 'Use a for loop that pushes into a named result array.' },
      ],
    },
  },
];
`;
}

export function getStylisticEslintConfig(): string {
    return `
import stylistic from '@stylistic/eslint-plugin';
export default [
  {
    files: ['**/*.ts'],
    plugins: { '@stylistic': stylistic },
    rules: {
      '@stylistic/brace-style': ['error', 'stroustrup'],
    },
  },
];
`;
}

export function setUpRepo(headSource: string): string {
    const dir = mkdtempSync(`${tmpdir()}/debt-ratchet-`);
    spawnSync("git", ["init"], { cwd: dir });
    spawnSync("git", ["config", "user.email", "test@test.com"], { cwd: dir });
    spawnSync("git", ["config", "user.name", "test"], { cwd: dir });
    writeFileSync(`${dir}/eslint.config.js`, getEslintConfig());
    writeFileSync(`${dir}/subject.ts`, headSource);
    // A test file holds only imports and test() calls since 2026-12-10.
    // writeFileSync(`${dir}/subject.test.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    writeFileSync(`${dir}/subject.test.ts`, "import { test } from \"node:test\";\n\ntest(\"a\", () => {});\n");
    spawnSync("git", ["add", "-A"], { cwd: dir });
    spawnSync("git", ["commit", "-m", "initial"], { cwd: dir });
    return dir;
}

export function writeTranscript(dir: string, filePath: string): string {
    const path = `${dir}/transcript.jsonl`;
    const lines = [
        JSON.stringify({ type: "user", message: { content: "add a helper" } }),
        JSON.stringify({
            type: "assistant",
            message: {
                content: [{ type: "tool_use", name: "Edit", input: { file_path: filePath } }],
            },
        }),
    ];
    writeFileSync(path, `${lines.join("\n")}\n`);
    return path;
}

export function executeHook(input: object): string {
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchet.ts`], {
        input: JSON.stringify({ settings: getDebtSettings(), ...input }),
        encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
}

export function executeReport(repo: string): string {
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchetReport.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
}

export function readDebtLog(output: string): { logPath: string; log: DebtLog } {
    const match = output.match(/^Debt log written: (.+)$/m);
    assert.ok(match, `no "Debt log written:" line in output: ${output}`);
    const logPath = match[1];
    assert.ok(existsSync(logPath));
    const log = JSON.parse(readFileSync(logPath, "utf8"));
    return { logPath, log };
}
