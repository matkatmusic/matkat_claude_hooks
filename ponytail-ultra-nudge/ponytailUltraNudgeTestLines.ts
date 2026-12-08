export function buildTypedLine(commandName: string, args: string): string {
    const typedPrompt = {
        type: "user",
        message: {
            role: "user",
            content: `<command-message>ponytail</command-message>\n<command-name>${commandName}</command-name>\n<command-args>${args}</command-args>`,
        },
    };
    return JSON.stringify(typedPrompt);
}

export function buildSkillLine(skill: string, args: string): string {
    const skillCall = {
        type: "assistant",
        message: { role: "assistant", content: [{ type: "tool_use", name: "Skill", input: { skill, args } }] },
    };
    return JSON.stringify(skillCall);
}

// export { buildTypedLine as typedLine, buildSkillLine as skillLine };
