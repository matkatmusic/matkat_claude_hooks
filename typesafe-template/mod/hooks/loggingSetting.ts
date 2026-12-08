import type { EngineInterface } from 'claude-code';

class LoggingSetting {
    private static instance: LoggingSetting | undefined;
    public shouldLogResponse: boolean = true;

    private constructor() {}

    public static getInstance(): LoggingSetting {
        if (!LoggingSetting.instance)
            LoggingSetting.instance = new LoggingSetting();
        return LoggingSetting.instance;
    }
}

export function getShouldLogResponse(): boolean {
    return LoggingSetting.getInstance().shouldLogResponse;
}

async function readLoggingSetting($: EngineInterface, dispatchFilePath: string): Promise<boolean | undefined> {
    const fileExists = await $.fs.exists(dispatchFilePath);
    if (fileExists) {
        const dispatchSettings = JSON.parse(await $.fs.read(dispatchFilePath));
        if (typeof dispatchSettings.values === 'object') {
            const modValues = dispatchSettings.values[$.plugin.name];
            if (modValues !== undefined) {
                if (modValues.loggingEnabled !== undefined)
                    return modValues.loggingEnabled;
            }
        }
    }
    return undefined;
}

export async function loadLoggingSetting($: EngineInterface): Promise<void> {
    const dispatcherFolder = `${$.plugin.root}/../../dispatcher`;
    const userLoggingSetting = await readLoggingSetting($, `${dispatcherFolder}/user-dispatch.json`);
    if (userLoggingSetting !== undefined) {
        LoggingSetting.getInstance().shouldLogResponse = userLoggingSetting;
        return;
    }
    const defaultLoggingSetting = await readLoggingSetting($, `${dispatcherFolder}/dispatch.json`);
    if (defaultLoggingSetting !== undefined)
        LoggingSetting.getInstance().shouldLogResponse = defaultLoggingSetting;
}
