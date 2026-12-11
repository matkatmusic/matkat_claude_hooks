// test-helpers
export function getWaitLoopTask() {
    return { id: 'b1', type: 'shell', status: 'running', description: 'wait loop', command: 'while true; do sleep 1; done' } as const;
}
