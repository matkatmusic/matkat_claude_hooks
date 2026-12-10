import type { EngineInterface } from 'claude-code';
export function getPluginName(): string {
    return 'idle-state';
}

export function getMsPerMinute(): number {
    return 60 * 1000;
}

export function getIdleMinutesKey(): string {
    return 'CLAUDE_HOOKS_IDLE_MINUTES';
}

export function getLateLimitMinutes(): number {
    return 58;
}

export function getExitKeyDelayMinutes(): number {
    return 1 / 60;
}

export function getIdleStateFolderName(): string {
    return '.idleState';
}

export function getRegexSpecialCharacters(): string {
    return '\\^$.|?*+()[]{}';
}

export function getPushKeysScript(): string {
    return "import os, fcntl, termios\nfd = os.open('/dev/tty', os.O_RDWR)\nfor key in b'2\\r':\n    fcntl.ioctl(fd, termios.TIOCSTI, bytes([key]))";
}

class IdleState {
    private static instance: IdleState | undefined = undefined;
    public isWritingState = false;
    public stateFilePath: string | undefined = undefined;
    public handoffStateFilePath: string | undefined = undefined;
    public idleTimer: { cancel: () => void } | undefined = undefined;
    public lastAnswerAt = 0;
    public statePrompt = '';
    public transcriptPath: string | undefined = undefined;

    private constructor() {
        this.isWritingState = false;
    }

    public static getInstance(): IdleState {
        if (IdleState.instance === undefined)
            IdleState.instance = new IdleState();
        return IdleState.instance;
    }
}

export function getIdleState(): IdleState {
    return IdleState.getInstance();
}

async function getStopHooksOffMarkerPath($: EngineInterface): Promise<string> {
    const sessionId = await $.session.id();
    return `${$.plugin.root}/../../dispatcher/stop-hooks-off/${sessionId}`;
}

export async function writeStopHooksOffMarker($: EngineInterface) {
    await $.fs.write(await getStopHooksOffMarkerPath($), '');
}

export async function removeStopHooksOffMarker($: EngineInterface) {
    await $.process.run(['rm', '-f', await getStopHooksOffMarkerPath($)]);
}

export function clearState<E, R>(_$: unknown, e: E, next: (e: E) => R): R {
    getIdleState().stateFilePath = undefined;
    getIdleState().isWritingState = false;
    return next(e);
}

export function formatTwoDigits(n: number): string {
    return String(n).padStart(2, '0');
}

export function encodeRegexCharacters(text: string): string {
    let escaped = '';
    for (const character of text) {
        const isSpecial = getRegexSpecialCharacters().includes(character);
        if (isSpecial)
            escaped += '\\';
        escaped += character;
    }
    return escaped;
}
