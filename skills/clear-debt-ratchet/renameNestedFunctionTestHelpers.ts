// test-helpers
// Source text with two functions of one name inside two owners.
export function getTwoOwnersText(firstName: string, secondName: string): string {
    const first = `export function first() {\n    function ${firstName}() { return 1; }\n    return ${firstName}();\n}\n`;
    const second = `export function second() {\n    function ${secondName}() { return 2; }\n    return ${secondName};\n}\n`;
    return first + second;
}
