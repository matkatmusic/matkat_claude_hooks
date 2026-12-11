// test-helpers
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function getSession(): string {
    return "test-session";
}

export function buildLongComment(label: string): string {
    const words: string[] = [];
    for (let wordNumber = 0; wordNumber < 22; wordNumber++) {
        words.push(`word${wordNumber}`);
    }
    return `// ${label} ${words.join(" ")}`;
}

export function createQuotaFixture() {
    const dir = mkdtempSync(join(tmpdir(), "reflow-quota-"));
    const filePath = join(dir, "target.ts");
    return { quotaDir: join(dir, "state"), filePath };
}

export function readQuotaState(quotaDir: string) {
    return JSON.parse(readFileSync(join(quotaDir, `${getSession()}.json`), "utf8"));
}
