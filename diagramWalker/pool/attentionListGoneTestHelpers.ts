// test-helpers Runs the leaveOut command of attentionList.ts with a hand-made debt list.
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";

export function executeLeaveOut(repo: string, debtLines: string[]): string {
    return executeDebtCommand("pool/attentionList.ts", ["leaveOut", repo, debtLines.join("\n")]).stdout;
}
