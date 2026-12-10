async function main(): Promise<void> {
    const isTeamModeRequested = process.argv.slice(2).includes("--team");
    if (isTeamModeRequested) {
        const teamStarter = await import("./teamSession/startClaudeTeam.ts");
        teamStarter.main();
    }
    else {
        const singleChatStarter = await import("./individualSession/startClaudeTmux.ts");
        singleChatStarter.main();
    }
}

if (import.meta.main) {
    main();
}
export {};
