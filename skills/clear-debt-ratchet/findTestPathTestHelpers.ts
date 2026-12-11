// test-helpers
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import type { SourceFacts } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

type Detail = DebtLog["details"][string];

export function createRepo(files: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/fix prompt-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(`${repo}/${path}`), { recursive: true });
        writeFileSync(`${repo}/${path}`, text);
    }
    return repo;
}

export function createDetail(values: Partial<Detail>): Detail {
    return { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 10, missingTest: false, ...values };
}

export function createSourceFacts(values: Partial<SourceFacts>): SourceFacts {
    return { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues: [], ...values };
}
