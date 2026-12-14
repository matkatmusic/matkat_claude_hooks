// The block that follows the debt questions of the sketch.
import { DebtKind } from "./debtKinds.ts";
// import { formatDebtKey, isDebtPresent, type RunDebt } from "./runDebt.ts";
import type { RunDebt } from "./runDebt.ts";
import { SketchBlock } from "./sketchBlock.ts";

// One pair per question, in the order of the sketch.
function listKindBlocks(): [DebtKind, SketchBlock][] {
    return [
        [DebtKind.FileName, SketchBlock.B_RENAME_FILES],
        [DebtKind.LongFile, SketchBlock.B_SPLIT_FILES],
        [DebtKind.FunctionName, SketchBlock.B_RENAME_FUNCTIONS],
        [DebtKind.LongFunction, SketchBlock.B_REFACTOR_LONG_FUNCTIONS],
        [DebtKind.GlobalVariable, SketchBlock.B_CONVERT_GLOBAL_VARIABLES],
        [DebtKind.TestForm, SketchBlock.B_FIX_TEST_FILE_FORM_DEBT],
        // [DebtKind.TypeError, SketchBlock.B_FIX_TYPE_CHECK_DEBT],
        [DebtKind.TypeError, SketchBlock.B_FIX_OTHER_DEBT],
        [DebtKind.Other, SketchBlock.B_FIX_OTHER_DEBT],
    ];
}

export function selectFixBlock(debt: RunDebt): SketchBlock {
    for (const [kind, block] of listKindBlocks()) {
        const hasDebtOfKind = debt[kind].length > 0;
        if (hasDebtOfKind)
            return block;
    }
    return SketchBlock.B_GET_ALL_FILES_IN_REPO;
}

// Turned off: selectLapWork in stuckItems.ts chooses the box of a lap now.
// export function selectLoopBlock(debt: RunDebt, debtKeys: string[]): SketchBlock {
//     const hasDebt = isDebtPresent(debt);
//     if (!hasDebt)
//         return SketchBlock.B_EXIT_DEBT_FIXING_LOOP;
//     const isRepeatedDebt = debtKeys.includes(formatDebtKey(debt));
//     if (isRepeatedDebt)
//         return SketchBlock.B_STOP_NO_DEBT_REMOVED;
//     return selectFixBlock(debt);
// }
