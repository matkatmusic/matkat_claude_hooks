function getWholePlaceholderPattern(): RegExp {
    return /^\{\{\s*([^{}\s]+)\s*\}\}$/;
}

function getPlaceholderPattern(): RegExp {
    return /\{\{\s*([^{}\s]+)\s*\}\}/g;
}

interface PlaceholderSources { hook: unknown; other: Record<string, unknown> }

function readSourceValue(sources: PlaceholderSources, path: string): unknown {
    let value: unknown = sources;
    for (const key of path.split('.'))
        value = (value as Record<string, unknown> | null | undefined)?.[key];
    if (value === undefined)
        throw new Error(`typesafe-template: state.json placeholder {{${path}}} has no value`);
    return value;
}

function formatValueAsText(value: unknown): string {
    if (typeof value === 'string')
        return value;
    return JSON.stringify(value);
}

function fillText(text: string, sources: PlaceholderSources): unknown {
    const wholeMatch = getWholePlaceholderPattern().exec(text);
    if (wholeMatch !== null)
        return readSourceValue(sources, wholeMatch[1]!);
    function fillPlaceholder(_placeholder: string, path: string): string {
        return formatValueAsText(readSourceValue(sources, path));
    }
    return text.replace(getPlaceholderPattern(), fillPlaceholder);
}

function fillStateList(items: unknown[], sources: PlaceholderSources): unknown[] {
    const filledItems: unknown[] = [];
    for (const item of items)
        filledItems.push(fillStateTemplate(item, sources));
    return filledItems;
}

export function fillStateTemplate(template: unknown, sources: PlaceholderSources): unknown {
    if (typeof template === 'string')
        return fillText(template, sources);
    if (typeof template !== 'object')
        return template;
    if (template === null)
        return template;
    const isList = Array.isArray(template);
    if (isList)
        return fillStateList(template, sources);
    const filledFields: Record<string, unknown> = {};
    for (const [fieldName, fieldValue] of Object.entries(template))
        filledFields[fieldName] = fillStateTemplate(fieldValue, sources);
    return filledFields;
}
