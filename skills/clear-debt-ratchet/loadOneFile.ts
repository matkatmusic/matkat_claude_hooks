#!/usr/bin/env bun
async function main(): Promise<void> {
    await import(process.argv[2]);
}

if (import.meta.main) {
    main();
}
