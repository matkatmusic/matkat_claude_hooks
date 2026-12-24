// The work type of a debt line.
// import { DebtKind, getDebtKindOfMessage } from "./debtKinds.ts";
import { SameNameMessage } from "../../debt-ratchet/debtSameFunctionName.ts";
import { getDebtFile } from "./stuckItems.ts";

// The order of the members is the priority order.
export enum WorkType {
    FileDoesNotParse = "fileDoesNotParse",
    FileName = "fileName",
    LongFile = "longFile",
    TopLevelFileDebt = "topLevelFileDebt",
    // Its round ends before the function name round starts.
    SameFunctionName = "sameFunctionName",
    FunctionName = "functionName",
    // No debt line gives this one: the function renames write its queue.
    RenameLeftover = "renameLeftover",
    LongFunction = "longFunction",
    CodeShape = "codeShape",
    // TestName = "testName",
    // MissingTest = "missingTest",
    TestDebt = "testDebt",
    TypeScriptOnly = "typeScriptOnly",
    PythonOnly = "pythonOnly",
    Other = "other",
    // No debt line gives these two: only a program writes their queues.
    FileNameByHand = "fileNameByHand",
    FailingTest = "failingTest",
}

// function getWorkTypeOfMessage(message: string): WorkType {
//     const kind = getDebtKindOfMessage(message);
//     if (kind === DebtKind.FileName)
//         return WorkType.FileName;
//     if (kind === DebtKind.FunctionName)
//         return WorkType.FunctionName;
//     if (kind === DebtKind.LongFunction)
//         return WorkType.LongFunction;
//     return WorkType.Other;
// }

// The first pattern that matches the message wins.
function listMessagePatterns(): [RegExp, WorkType][] {
    return [
        [/^(Parsing error:|invalid-syntax )/, WorkType.FileDoesNotParse],
        [/^(bad file name$|The filename ")/, WorkType.FileName],
        [/^(\d+ lines, the limit is \d+|longer than the limit, \d+ lines)$/, WorkType.LongFile],
        [/^(No global variables|Write code inside functions\.|A file with a #! first line needs)/, WorkType.TopLevelFileDebt],
        [new RegExp(`^${SameNameMessage.Start}`), WorkType.SameFunctionName],
        [/^Function names need a verb/, WorkType.FunctionName],
        [/ has too many lines \(\d+\)\. Maximum allowed is \d+\.$/, WorkType.LongFunction],
        [/^(Use a for loop that |Name the regex as a const|One named boolean per side|Assign the call result to a named )/, WorkType.CodeShape],
        [/^(Put the condition in a named |Break the chain:|Pass a named function)| should be initialized on declaration\.$/, WorkType.CodeShape],
        [/^(missing test$|test name "|a test name is two times|A test file holds only imports|Write the test body inside test)/, WorkType.TestDebt],
        [/^long comment$/, WorkType.Other],
    ];
}

function getWorkTypeOfPath(filePath: string): WorkType {
    // The path can end with a line number.
    const typeScriptPattern = /\.(ts|js)(:\d+)?$/;
    const pythonPattern = /\.py(:\d+)?$/;
    const isTypeScript = typeScriptPattern.test(filePath);
    if (isTypeScript)
        return WorkType.TypeScriptOnly;
    const isPython = pythonPattern.test(filePath);
    if (isPython)
        return WorkType.PythonOnly;
    return WorkType.Other;
}

export function getWorkTypeOfLine(debtLine: string): WorkType {
    // The message follows the first ": ", after the path and the optional line number.
    const message = debtLine.slice(debtLine.indexOf(": ") + 2);
    for (const [pattern, workType] of listMessagePatterns()) {
        const isOfType = pattern.test(message);
        if (isOfType)
            return workType;
    }
    return getWorkTypeOfPath(getDebtFile(debtLine));
}
