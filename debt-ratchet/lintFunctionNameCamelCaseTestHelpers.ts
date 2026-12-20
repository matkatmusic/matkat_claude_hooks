// test-helpers
import { listMessagesWithText, scanSourceText } from "./lintRuleTestHelper.ts";

export function countFunctionNameMessages(functionName: string): number {
    const messages = scanSourceText("subject.ts", `export function ${functionName}() {}\n`);
    return listMessagesWithText(messages, "Function names need a verb").length;
}
