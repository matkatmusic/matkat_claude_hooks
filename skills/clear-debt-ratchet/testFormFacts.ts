/* Out of use: S_TURN_OFF_OLD. No file imports it.
// The facts of one prompt job. In the tests phase: the test file form work only.
// Turned off: filterDebtLog with DebtKind.TestForm gives the form messages, and buildFixPrompt gives the facts.
// import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
// import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
// import { DebtKind } from "./debtKinds.ts";
// import { listTestFileMessages } from "./debtPhases.ts";
// import type { RenameEntry } from "./exportedFunctionsToName.ts";
// import { getDebtCheckCommand, listCheckPaths } from "./formatDebtCheck.ts";
// import type { DebtLog } from "./orderDebtFixes.ts";
// import type { SourceFacts } from "./sourceFacts.ts";
//
// function listFormMessages(eslintMessages: EslintMessage[]): EslintMessage[] {
//     const formTexts = listTestFileMessages();
//     const formMessages: EslintMessage[] = [];
//     for (const entry of eslintMessages) {
//         const isFormMessage = formTexts.includes(entry.message);
//         if (isFormMessage)
//             formMessages.push(entry);
//     }
//     return formMessages;
// }
//
// export function collectJobFacts(sourcePath: string, projectTop: string, detail: DebtLog["details"][string], sourceFacts: SourceFacts | undefined, renameEntries: RenameEntry[], isTestFormOnly: boolean): FixFacts {
//     if (isTestFormOnly)
//         return collectTestFormFacts(sourcePath, projectTop, detail);
//     return collectFixFacts(sourcePath, projectTop, detail, sourceFacts, renameEntries);
// }
//
// export function collectTestFormFacts(sourcePath: string, projectTop: string, detail: DebtLog["details"][string]): FixFacts {
//     const formDetail = { ...detail, eslintMessages: listFormMessages(detail.eslintMessages!), longCommentLines: [], missingTest: false };
//     const facts = collectFixFacts(sourcePath, projectTop, formDetail, undefined, []);
//     const checkCommand = getDebtCheckCommand(listCheckPaths(sourcePath, facts.testPath), DebtKind.TestForm);
//     return { ...facts, checkCommand, isTestFormOnly: true };
// }
*/
