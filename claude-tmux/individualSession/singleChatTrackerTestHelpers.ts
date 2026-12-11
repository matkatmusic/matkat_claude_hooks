// test-helpers
import { spawn } from "node:child_process";

export function spawnTrackerWriterProcess(trackerPath: string): Promise<{ exitCode: number | null; stdout: string }> {
    const code = `import { updateTrackerWithNextChatNumber } from "${import.meta.dirname}/singleChatTracker.ts"; const numbers = []; for (let index = 0; index < 20; index++) { numbers.push(updateTrackerWithNextChatNumber(${JSON.stringify(trackerPath)}, "bed helper", 0)); } console.log(JSON.stringify(numbers));`;
    const childProcess = spawn("bun", ["-e", code], { env: { ...process.env, BUN_JSC_useTailCalls: "0" } });
    return new Promise((resolve) => {
        let stdout = "";
        function appendChunkToStdout(chunk: Buffer): void {
            stdout += chunk;
        }
        function reportExitCodeAndStdout(exitCode: number | null): void {
            resolve({ exitCode, stdout });
        }
        childProcess.stdout.on("data", appendChunkToStdout);
        childProcess.on("close", reportExitCodeAndStdout);
    });
}

export function compareNumbersAscending(left: number, right: number): number {
    return left - right;
}
