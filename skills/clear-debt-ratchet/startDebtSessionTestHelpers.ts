// test-helpers
import { launchDebtSession } from "./startDebtSession.ts";
import type { DebtSessionSteps } from "./debtSessionSteps.ts";

export interface CallRecord {
    name: string;
    args: unknown[];
}

export interface RecordingSteps {
    steps: DebtSessionSteps;
    calls: CallRecord[];
}

export interface RecordingOptions {
    gitRoot?: string;
    isSessionTaken?: boolean;
    isGitRootMissing?: boolean;
}

export function getFakeOverseerPane(): string {
    return "%7";
}

function buildRecordingGitSteps(calls: CallRecord[], options: RecordingOptions): Pick<DebtSessionSteps, "findGitRoot" | "isSessionTaken"> {
    return {
        findGitRoot: () => {
            calls.push({ name: "findGitRoot", args: [] });
            if (options.isGitRootMissing)
                throw new Error("not a git repository");
            return options.gitRoot ?? "/work/my.repo";
        },
        isSessionTaken: (sessionName) => {
            calls.push({ name: "isSessionTaken", args: [sessionName] });
            return options.isSessionTaken ?? false;
        },
    };
}

function buildRecordingStartSteps(calls: CallRecord[]): Pick<DebtSessionSteps, "launchClaudeTmux" | "openWalkerLogPane" | "findOverseerPane" | "waitForChatReady"> {
    return {
        launchClaudeTmux: (commandWords, workFolder) => {
            calls.push({ name: "launchClaudeTmux", args: [commandWords, workFolder] });
        },
        openWalkerLogPane: (sessionName, gitRoot) => {
            calls.push({ name: "openWalkerLogPane", args: [sessionName, gitRoot] });
        },
        findOverseerPane: (sessionName) => {
            calls.push({ name: "findOverseerPane", args: [sessionName] });
            return getFakeOverseerPane();
        },
        waitForChatReady: (pane, chatName) => {
            calls.push({ name: "waitForChatReady", args: [pane, chatName] });
        },
    };
}

function buildRecordingSendSteps(calls: CallRecord[]): Pick<DebtSessionSteps, "sendTextToChat" | "spawnWatcher"> {
    return {
        sendTextToChat: (pane, chatName, text) => {
            calls.push({ name: "sendTextToChat", args: [pane, chatName, text] });
        },
        spawnWatcher: (sessionName, gitRoot) => {
            calls.push({ name: "spawnWatcher", args: [sessionName, gitRoot] });
        },
    };
}

export function createRecordingSteps(options: RecordingOptions = {}): RecordingSteps {
    const calls: CallRecord[] = [];
    const steps: DebtSessionSteps = { ...buildRecordingGitSteps(calls, options), ...buildRecordingStartSteps(calls), ...buildRecordingSendSteps(calls) };
    return { steps, calls };
}

export function listCallNames(calls: CallRecord[]): string[] {
    const callNames: string[] = [];
    for (const call of calls)
        callNames.push(call.name);
    return callNames;
}

export function findCall(calls: CallRecord[], callName: string): CallRecord {
    for (const call of calls) {
        if (call.name === callName)
            return call;
    }
    throw new Error(`no call named ${callName}`);
}

export function readWordAfter(words: string[], flag: string): string {
    return words[words.indexOf(flag) + 1];
}

export function launchWithRecordingSteps(helperCount: number | string, options: RecordingOptions = {}): { sessionName: string; calls: CallRecord[] } {
    const recording = createRecordingSteps(options);
    const sessionName = launchDebtSession(helperCount, recording.steps);
    return { sessionName, calls: recording.calls };
}

export function launchAndReadSessionNameOfRepo(gitRoot: string): string {
    return launchWithRecordingSteps(2, { gitRoot }).sessionName;
}

export function buildLaunchCall(helperCount: number | string, recording: RecordingSteps): () => string {
    return function launchWithRecording(): string {
        return launchDebtSession(helperCount, recording.steps);
    };
}
