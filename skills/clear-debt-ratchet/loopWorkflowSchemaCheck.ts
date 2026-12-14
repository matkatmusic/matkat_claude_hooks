// test-helpers The real agent() does not start with a schema that has a number range with no number in it.
export function assertSchemaAdmitsAValue(schema: unknown): void {
    const isLeaf = typeof schema !== "object" || schema === null;
    if (isLeaf)
        return;
    const { minimum = -Infinity, maximum = Infinity } = schema as { minimum?: number; maximum?: number };
    if (minimum > maximum)
        throw new Error(`The schema admits no number: ${JSON.stringify(schema)}`);
    for (const value of Object.values(schema))
        assertSchemaAdmitsAValue(value);
}
