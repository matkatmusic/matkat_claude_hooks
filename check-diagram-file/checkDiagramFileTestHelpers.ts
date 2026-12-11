// test-helpers
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { validateDiagramFile } from "./checkDiagramFile.ts";

export function createFakeChecker(script: string): string {
    const checkerPath = join(mkdtempSync(join(tmpdir(), "fake checker ")), "fakeChecker.ts");
    writeFileSync(checkerPath, script);
    return checkerPath;
}

export function buildInput(checkerPath: string, filePath: string) {
    return { settings: { CLAUDE_HOOKS_CHECK_DIAGRAM_FILE_CHECKER_PATH: checkerPath }, tool_input: { file_path: filePath } };
}

export function executeWithMissingChecker(filePath: string) {
    return validateDiagramFile(buildInput("/no/such/checkDiagram.ts", filePath));
}
