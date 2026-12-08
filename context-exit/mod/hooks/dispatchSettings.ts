import type { EngineInterface } from 'claude-code';

function getPluginName(): string {
    return 'context-exit';
}

function getToastMilliseconds(): number {
    return 60000;
}

function getDispatcherDir(): string {
    return '../../dispatcher';
}

async function parseDefaultFile($: EngineInterface): Promise<{ enablements: Record<string, Record<string, boolean>>; values?: Record<string, Record<string, string | boolean>> }> {
    return JSON.parse(await $.fs.read(`${$.plugin.root}/${getDispatcherDir()}/dispatch.json`));
}

async function parseUserFile($: EngineInterface): Promise<{ enablements: Record<string, Record<string, boolean>>; values?: Record<string, Record<string, string | boolean>> } | undefined> {
    const userPath = `${$.plugin.root}/${getDispatcherDir()}/user-dispatch.json`;
    const hasUserFile = await $.fs.exists(userPath);
    if (!hasUserFile)
        return undefined;
    return JSON.parse(await $.fs.read(userPath));
}

function getEnablement(file: { enablements: Record<string, Record<string, boolean>> }, pluginName: string, event: string): boolean | undefined {
    return file.enablements[pluginName]?.[event];
}

async function readDefault($: EngineInterface, pluginName: string, event: string): Promise<boolean> {
    const defaults = await parseDefaultFile($);
    const defaultValue = getEnablement(defaults, pluginName, event);
    if (defaultValue === undefined)
        throw new Error(`dispatch.json has no enablement for ${pluginName} ${event}`);
    return defaultValue;
}

async function readUser($: EngineInterface, pluginName: string, event: string): Promise<boolean | undefined> {
    const user = await parseUserFile($);
    if (user === undefined)
        return undefined;
    return getEnablement(user, pluginName, event);
}

async function isEventEnabled($: EngineInterface, pluginName: string, event: string): Promise<boolean> {
    const userValue = await readUser($, pluginName, event);
    if (userValue !== undefined)
        return userValue;
    return await readDefault($, pluginName, event);
}

function getValue(file: { values?: Record<string, Record<string, string | boolean>> }, section: string, key: string): string | boolean | undefined {
    return file.values?.[section]?.[key];
}

async function readValue($: EngineInterface, section: string, key: string): Promise<string | boolean> {
    const user = await parseUserFile($);
    if (user !== undefined) {
        const userValue = getValue(user, section, key);
        if (userValue !== undefined)
            return userValue;
    }
    const defaults = await parseDefaultFile($);
    const defaultValue = getValue(defaults, section, key);
    if (defaultValue === undefined)
        throw new Error(`dispatch.json has no value for ${section} ${key}`);
    return defaultValue;
}

export { getPluginName, getToastMilliseconds, getDispatcherDir, isEventEnabled, readValue };
