// test-helpers
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function getCommitIdentity(): string[] {
    return ["-c", "user.name=test", "-c", "user.email=test@test"];
}

export function createInnerRepository(root: string): string {
    const innerPath = join(root, "inner");
    mkdirSync(innerPath);
    execFileSync("git", ["init"], { cwd: innerPath });
    writeFileSync(join(innerPath, "inner.ts"), "keep();\n// doThing();\n");
    execFileSync("git", ["add", "."], { cwd: innerPath });
    execFileSync("git", [...getCommitIdentity(), "commit", "-m", "inner"], { cwd: innerPath });
    return innerPath;
}

export function createOuterRepositoryWithSubmodule(root: string, innerPath: string): string {
    const outerPath = join(root, "outer");
    mkdirSync(outerPath);
    execFileSync("git", ["init"], { cwd: outerPath });
    execFileSync("git", ["-c", "protocol.file.allow=always", "submodule", "add", innerPath, "sub"], { cwd: outerPath });
    execFileSync("git", [...getCommitIdentity(), "commit", "-m", "outer"], { cwd: outerPath });
    return outerPath;
}
