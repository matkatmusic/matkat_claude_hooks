// launchLap works on the first debt phase, and a phase command works on its phase only.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { DebtPhase, listTestFileMessages } from "./debtPhases.ts";
import { readLapState } from "./lapState.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { launchLap } from "./startLapLaunch.ts";
import { createDebtRepo, createSettings } from "./startLapLaunchTestHelper.ts";

// a.ts has style debt, b.test.ts has test file form debt.
function createFormRepo(): { repo: string; log: DebtLog } {
    const { repo, log } = createDebtRepo();
    writeFileSync(`${repo}/b.test.ts`, "const x = 1;\n");
    const message = { line: 1, column: 1, message: listTestFileMessages()[0] };
    const detail = { eslintLines: [1], eslintMessages: [message], longCommentLines: [], lineCount: 1, missingTest: false };
    const bothLog: DebtLog = { files: { ...log.files, "b.test.ts": 1 }, total: 2, details: { ...log.details, "b.test.ts": detail } };
    writeFileSync(`${repo}/log.json`, JSON.stringify(bothLog));
    return { repo, log: bothLog };
}

function assertTheTestsPhaseGivesOnlyTheTestFormFilesToTheFixLap(): void {
    const { repo, log } = createFormRepo();
    const report = launchLap(createSettings(repo), log, [], ["a.ts", "b.test.ts"]);
    assert.deepEqual([report.action, report.fixFileCount], ["fix", 1]);
    assert.ok(readLapState(repo).lastLapDebtLines![0].startsWith("b.test.ts:1: "));
}

function assertAPhaseCommandStopsWhenAnEarlierPhaseHasDebt(): void {
    const { repo, log } = createFormRepo();
    const report = launchLap({ ...createSettings(repo), onlyPhase: DebtPhase.Rest }, log, [], ["a.ts", "b.test.ts"]);
    assert.deepEqual([report.action, report.reason], ["stop", "run /clear-debt-ratchet tests first to clear 1 lines of test file form debt"]);
}

test("test_the_tests_phase_gives_only_the_test_form_files_to_the_fix_lap", assertTheTestsPhaseGivesOnlyTheTestFormFilesToTheFixLap);
test("test_a_phase_command_stops_when_an_earlier_phase_has_debt", assertAPhaseCommandStopsWhenAnEarlierPhaseHasDebt);
