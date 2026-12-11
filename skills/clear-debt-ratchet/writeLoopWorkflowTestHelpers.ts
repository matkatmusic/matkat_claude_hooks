// test-helpers
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { writeLoopWorkflowCopy } from "./writeLoopWorkflow.ts";

export function writeCopy(): { projectTop: string; scriptPath: string; text: string } {
    const projectTop = mkdtempSync(`${tmpdir()}/loop workflow-`);
    const scriptPath = writeLoopWorkflowCopy(6, 3, projectTop);
    return { projectTop, scriptPath, text: readFileSync(scriptPath, "utf8") };
}
