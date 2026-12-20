// test-helpers Turned off with listDebtLongFile.test.ts: listDebtItemsTestHelpers.ts builds the logs now.
// import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
//
// export function createLogOfOneFile(path: string, lineCount: number, missingTest: boolean = false, isFileNameLayer: boolean = false): DebtLog {
//     const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount, missingTest };
//     const debtCount = missingTest ? 1 : 0;
//     return { files: { [path]: debtCount }, total: debtCount, details: { [path]: detail }, isFileNameLayer };
// }
