// test-helpers
import { spawn } from "node:child_process";
import type { SessionState } from "./sessionState.ts";

export function getStateDir(): string {
    return "/some/state/dir";
}

export function markPonytailUltraInvoked(state: SessionState): void {
    state.ponytailUltraInvoked = true;
}

export function getWritesPerWriter(): number {
    return 20;
}

// A writer process: adds one name at a time, pausing between its read and write.
function getWriterCode(): string {
    return `
import { updateSessionState } from "${import.meta.dirname}/sessionState.ts";
for (let i = 0; i < ${getWritesPerWriter()}; i++) {
    updateSessionState(process.env.STATE_PATH, (state) => {
        const names = state.editedFiles ?? [];
        Bun.sleepSync(10);
        state.editedFiles = [...names, process.env.WRITER_NAME + i];
    });
}
`;
}

export function spawnWriter(statePath: string, writerName: string): Promise<number | null> {
    const writer = spawn("bun", ["-e", getWriterCode()], { env: { ...process.env, STATE_PATH: statePath, WRITER_NAME: writerName }, stdio: "inherit" });
    return new Promise((resolve) => writer.on("close", resolve));
}
