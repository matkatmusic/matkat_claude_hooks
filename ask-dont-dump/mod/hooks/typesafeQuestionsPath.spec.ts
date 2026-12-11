// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { listQuestionFilesRead } from "./typesafeQuestionsPathTestHelpers";

test("test_short_questions_path_reads_the_default_questions_file", async () => {
    // @ts-ignore import.meta.dirname has no type in this tsconfig
    const hooksFolder: string = import.meta.dirname;
    const filesRead = await listQuestionFilesRead(hooksFolder, "hooks/typesafeQuestions.json");
    expect(filesRead).toEqual([`${hooksFolder}/typesafeQuestions.json`]);
});

test("test_full_questions_path_reads_the_same_questions_file", async () => {
    // @ts-ignore import.meta.dirname has no type in this tsconfig
    const hooksFolder: string = import.meta.dirname;
    const filesRead = await listQuestionFilesRead(hooksFolder, `${hooksFolder}/typesafeQuestions.json`);
    expect(filesRead).toEqual([`${hooksFolder}/typesafeQuestions.json`]);
});
