// test-helpers Builds small Python repos and walks debtRatchetRunFreshStuck.mmd on them.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createGitFolder, executeWalker } from "./walkDiagramTestHelpers.ts";

const LONG_COMMENT_LINE = "    # one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twentyone twentytwo twentythree twentyfour";

export function buildPythonSourceWithLongComments(functionName: string, longCommentCount: number): string {
    const lines: string[] = [`def ${functionName}():`];
    for (let index = 0; index < longCommentCount; index++)
        lines.push(LONG_COMMENT_LINE, `    step${index} = ${index}`);
    lines.push("    return 1", "");
    return lines.join("\n");
}

export function buildPythonTestForFunction(moduleName: string, functionName: string): string {
    return `from ${moduleName} import ${functionName}\n\n\ndef test_${functionName}_is_one():\n    assert ${functionName}() == 1\n`;
}

export function writeRepoFile(repo: string, fileName: string, text: string): void {
    writeFileSync(join(repo, fileName), text);
}

export function executeFreshStuckWalkStart(walkName: string, repo: string): { status: number | null; stdout: string; stderr: string; walkFolder: string } {
    const walkFolder = createGitFolder();
    // const diagramPath = join(import.meta.dirname, "debtRatchetRunFreshStuck.mmd");
    const diagramPath = join(import.meta.dirname, "diagrams", "debtRatchetRunFreshStuck.mmd");
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${repo}`], walkFolder);
    return { ...run, walkFolder };
}

export function countLongCommentItems(walkerOutput: string): number {
    return walkerOutput.split(": long comment").length - 1;
}
