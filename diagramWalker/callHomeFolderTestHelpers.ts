// test-helpers Builds a caller diagram that calls a diagram in a temporary home folder.
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGitFolder, getWalkerStateDirectory } from "./walkDiagramTestHelpers.ts";
import { createCalleeTextWithReturns, createCallerText, getLastCallCheck } from "./verifyTestHelpers.ts";
import { buildCalleeDiagramText } from "./walkCallTestHelpers.ts";

export function createCallerWithCalleeInHome(callText: string, calleeText: string = buildCalleeDiagramText()): { homeFolder: string; callerFolder: string; callerPath: string } {
    const homeFolder = realpathSync(mkdtempSync(join(tmpdir(), "walker-home-")));
    writeFileSync(join(homeFolder, "calleeInHome.mmd"), calleeText);
    // The program files of the Command blocks of the callee are beside the callee.
    writeFileSync(join(homeFolder, "lines.ts"), "");
    writeFileSync(join(homeFolder, "make.ts"), "");
    const callerFolder = createGitFolder();
    const callerPath = join(callerFolder, "caller.mmd");
    writeFileSync(callerPath, createCallerText("passes: repoFolder", getLastCallCheck(), callText));
    return { homeFolder, callerFolder, callerPath };
}

export function createCallerForTheCheckProgram(callText: string): { homeFolder: string; callerFolder: string; callerPath: string } {
    return createCallerWithCalleeInHome(callText, createCalleeTextWithReturns());
}

// The program reads the home folder from HOME, so the spawned program gets the temporary one.
export function executeProgramWithHome(programName: string, programArguments: string[], homeFolder: string, startFolder: string): { status: number | null; stdout: string; stderr: string } {
    const environment = { ...process.env, HOME: homeFolder, CLAUDE_CODE_SESSION_ID: "test-session", CLAUDE_HOOKS_SESSION_STATE_DIR: getWalkerStateDirectory() };
    const run = spawnSync("bun", [join(import.meta.dirname, programName), ...programArguments], { cwd: startFolder, encoding: "utf8", env: environment });
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}
