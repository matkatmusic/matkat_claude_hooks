#!/usr/bin/env bun
// Saves the type errors and the file texts from before the run. checkLap.ts compares with them.
import { writeTypeBaseline } from "./lapState.ts";
import { writeModLoadBaseline } from "./listModLoadFailures.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { executePythonChecks, listPythonLeftForYouLines, listPythonPaths } from "./pythonChecks.ts";
import { writeTestSnapshot } from "./testGuardPart4.ts";
import { executeTypeChecks, listTsconfigPaths } from "./typeChecks.ts";

async function main(): Promise<void> {
    const { repoRoot } = readDebtPaths(process.cwd());
    // const typeErrors = await executeTypeChecks(listTsconfigPaths(repoRoot));
    const pythonPaths = listPythonPaths(repoRoot);
    const hasPyright = Bun.which("pyright") !== null;
    const typeErrors = [...await executeTypeChecks(listTsconfigPaths(repoRoot)), ...await executePythonChecks(repoRoot, pythonPaths, hasPyright)];
    writeTypeBaseline(repoRoot, typeErrors);
    writeTestSnapshot(repoRoot);
    await writeModLoadBaseline(repoRoot);
    const report: Record<string, unknown> = { typeErrorsBeforeRunCount: typeErrors.length };
    const leftForYou = listPythonLeftForYouLines(pythonPaths, hasPyright);
    const hasLeftForYou = leftForYou.length > 0;
    if (hasLeftForYou)
        report.leftForYou = leftForYou;
    // console.log(JSON.stringify({ typeErrorsBeforeRunCount: typeErrors.length }));
    console.log(JSON.stringify(report));
}

if (import.meta.main) {
    main();
}
