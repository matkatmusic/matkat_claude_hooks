export function getPythonCommand(): string[] {
    return ["uv", "run", "--no-project", "--managed-python", "--python", "3.13", "python"];
}
