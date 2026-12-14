// The debt kind of a message, for the sketch questions and the check command.

// The order of the members is the order of the sketch questions.
export enum DebtKind {
    FileName = "fileName",
    LongFile = "longFile",
    FunctionName = "functionName",
    LongFunction = "longFunction",
    GlobalVariable = "globalVariable",
    TestForm = "testForm",
    TypeError = "typeError",
    Other = "other",
}

// No pattern gives LongFile or TypeError: they come from the line counts and the type checks.
function listKindPatterns(): [RegExp, DebtKind][] {
    return [
        [/^The filename "/, DebtKind.FileName],
        [/^(A test file holds only imports|Write the test body inside test)/, DebtKind.TestForm],
        [/^Function names need a verb/, DebtKind.FunctionName],
        [/ has too many lines \(\d+\)\. Maximum allowed is \d+\.$/, DebtKind.LongFunction],
        [/^No global variables/, DebtKind.GlobalVariable],
    ];
}

export function getDebtKindOfMessage(message: string): DebtKind {
    for (const [pattern, kind] of listKindPatterns()) {
        const isOfKind = pattern.test(message);
        if (isOfKind)
            return kind;
    }
    return DebtKind.Other;
}
