// test-helpers
import { scanSourceText, listMessagesWithRuleId } from "./lintRuleTestHelper.ts";
import type { LintMessage } from "./lintRuleTestHelper.ts";

export const CONDITION_RULE_ID = "local/condition-needs-named-const";

export function listConditionMessages(keyword: string, condition: string): LintMessage[] {
    const source = `export function getSample(): void {\n    ${keyword} (${condition})\n        return;\n}\n`;
    const messages = scanSourceText("subject.ts", source);
    return listMessagesWithRuleId(messages, CONDITION_RULE_ID);
}

export function countRestrictedSyntaxMessages(source: string): number {
    const messages = scanSourceText("subject.ts", source);
    return listMessagesWithRuleId(messages, "no-restricted-syntax").length;
}
