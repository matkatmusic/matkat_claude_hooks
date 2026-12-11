// test-helpers
import { execFileSync } from "node:child_process";
import type { TestRecord } from "./listTests.ts";
import { createRepo, createTestRecord } from "./tempRepoTestHelpers.ts";

// A repo with one test file of its own, and a real submodule "sub" with one test file.
export function createRepoWithSubmodule(): string {
    const innerRoot = createRepo({ "x.test.ts": "\n" });
    execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-q", "-m", "inner"], { cwd: innerRoot });
    const outerRoot = createRepo({ "a.test.ts": "\n" });
    execFileSync("git", ["-c", "protocol.file.allow=always", "submodule", "add", "-q", innerRoot, "sub"], { cwd: outerRoot });
    return outerRoot;
}

// A repo with test files that all import one source file, and one test record for each file.
export function createImportingRecords(fileCount: number): { repoRoot: string; records: TestRecord[] } {
    const files: Record<string, string> = { "shared.ts": "\n" };
    const records: TestRecord[] = [];
    for (let index = 1; index <= fileCount; index++) {
        const file = `t${index}.test.ts`;
        files[file] = 'import "./shared.ts";\n';
        records.push(createTestRecord({ file, title: `test_${index}` }));
    }
    return { repoRoot: createRepo(files), records };
}
