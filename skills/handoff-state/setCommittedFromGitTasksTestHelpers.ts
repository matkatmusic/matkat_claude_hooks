// test-helpers
export function createToolUseLine(id: string, name: string, input: object): object {
    return { type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", id, name, input }] } };
}

export function createToolResultLine(id: string, content: string | object[], isError?: boolean): object {
    return { type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content, is_error: isError }] } };
}

export function listCreatedTaskLines(): object[] {
    return [
        createToolUseLine("t1", "TaskCreate", { subject: "a" }),
        createToolResultLine("t1", "Task #508 created successfully: a"),
        createToolUseLine("t2", "TaskCreate", { subject: "b" }),
        createToolResultLine("t2", [{ type: "text", text: "Task #507 created successfully: b" }]),
        createToolUseLine("t3", "TaskCreate", { subject: "a" }),
        createToolResultLine("t3", "Task #508 created successfully: a"),
        createToolUseLine("t4", "TaskUpdate", { taskId: "9", status: "completed" }),
        createToolResultLine("t4", "Updated task #9 status"),
    ];
}

export function listFinishedTaskLines(): object[] {
    return [
        createToolUseLine("u1", "TaskUpdate", { taskId: "12", status: "in_progress" }),
        createToolResultLine("u1", "Updated task #12 status"),
        createToolUseLine("u2", "TaskUpdate", { taskId: "12", status: "completed" }),
        createToolResultLine("u2", "Updated task #12 status"),
        createToolUseLine("u3", "TaskUpdate", { taskId: "3", status: "deleted" }),
        createToolResultLine("u3", "Updated task #3 deleted"),
        createToolUseLine("u4", "TaskUpdate", { taskId: "12", status: "completed" }),
        createToolResultLine("u4", "Updated task #12 status"),
        createToolUseLine("u5", "TaskUpdate", { taskId: "77", status: "completed" }),
        createToolResultLine("u5", "Task not found", true),
    ];
}
