// Renames an exported function and its uses with the TypeScript language service. Usage: bun renameExportedFunction.ts <file> <old> <new>
// import { readFileSync, realpathSync } from "node:fs";
import { readFileSync, realpathSync } from "node:fs";
import { readTextIfPresent } from "./listedFiles.ts";
import { resolve } from "node:path";
import type ts from "typescript";
// import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { isPythonTestFile } from "../../debt-ratchet/debtPythonTestFile.ts";
import type { Compiler } from "./callOrigins.ts";
import { executePythonScript } from "./executePythonScript.ts";
import { listExportedFunctions } from "./exportedFunctions.ts";
import { listOldNameLines } from "./renameLeftovers.ts";
import { RefusedRenameError } from "./refusedRenameError.ts";
import { renamePythonFunction, validatePythonRename } from "./renamePythonFunction.ts";
import { writeRenamedFiles } from "./renameSpots.ts";
import { listRepoFiles, readGitLines } from "./repoFiles.ts";
import { loadSourceProgram } from "./sourceFacts.ts";

export interface RenameReport {
    changedFiles: number;
    leftoverLines: string[];
}

interface NameRules { FUNCTION_VERBS: string[]; VERB_WORD: string }

// The rules of the debt check, so the rename never differs from it.
function isNameAccepted(filePath: string, newName: string, rules: NameRules): boolean {
    if (!filePath.endsWith(".py")) {
        const verbName = new RegExp(rules.VERB_WORD);
        return verbName.test(newName);
    }
    const allowedPath = resolve(import.meta.dirname, "../../debt-ratchet/allowedNames.json");
    const allowedNames = JSON.parse(readFileSync(allowedPath, "utf8")).python;
    const request = { name: newName, functionVerbs: rules.FUNCTION_VERBS, allowedNames, isTestFile: isPythonTestFile(filePath) };
    const scriptPath = resolve(import.meta.dirname, "../../debt-ratchet/validatePythonName.py");
    return !executePythonScript<{ isFlagged: boolean }>(scriptPath, request).isFlagged;
}

function validateNewName(filePath: string, newName: string): void {
    const verbListPath = resolve(import.meta.dirname, "../../debt-ratchet/eslint.config.js");
    const rules: NameRules = require(verbListPath);
    if (isNameAccepted(filePath, newName, rules))
        return;
    // This pattern only picks the reason text.
    const underscoreAfterVerb = new RegExp(`^([a-z0-9]+_)?(${rules.FUNCTION_VERBS.join("|")})([A-Z0-9][a-zA-Z0-9]*)?_`);
    const hasUnderscoreAfterVerb = underscoreAfterVerb.test(newName.replace(/^_+/, ""));
    if (hasUnderscoreAfterVerb)
        throw new RefusedRenameError(`${newName} has an underscore after the verb`);
    throw new RefusedRenameError(`${newName} does not start with a verb of FUNCTION_VERBS in ${verbListPath}`);
}

function readSnapshot(typescript: typeof ts, filePath: string): ts.IScriptSnapshot | undefined {
    const isFile = typescript.sys.fileExists(filePath);
    if (!isFile)
        return undefined;
    // return typescript.ScriptSnapshot.fromString(readFileSync(filePath, "utf8"));
    const text = readTextIfPresent(filePath);
    if (text === undefined)
        return undefined;
    return typescript.ScriptSnapshot.fromString(text);
}

function listTypescriptFiles(repoRoot: string): string[] {
    const filePaths: string[] = [];
    // for (const filePath of listFilesToScan(repoRoot)) {
    for (const filePath of listRepoFiles(repoRoot)) {
        const isTypescript = filePath.endsWith(".ts");
        if (isTypescript)
            filePaths.push(filePath);
    }
    return filePaths;
}

export function createRepoLanguageService(typescript: typeof ts, options: ts.CompilerOptions, repoRoot: string): ts.LanguageService {
    const filePaths = listTypescriptFiles(repoRoot);
    return typescript.createLanguageService({
        getScriptFileNames: () => filePaths,
        getScriptVersion: () => "0",
        getScriptSnapshot: readSnapshot.bind(null, typescript),
        getCurrentDirectory: () => repoRoot,
        getCompilationSettings: () => options,
        getDefaultLibFileName: typescript.getDefaultLibFilePath,
        fileExists: typescript.sys.fileExists,
        readFile: typescript.sys.readFile,
    });
}

function validateExportedFunction(compiler: Compiler, sourceFile: ts.SourceFile, oldName: string): void {
    let isExported = false;
    for (const exported of listExportedFunctions(compiler, sourceFile)) {
        const isOldName = exported.functionName === oldName;
        if (isOldName)
            isExported = true;
    }
    if (!isExported)
        throw new RefusedRenameError(`${sourceFile.fileName} exports no function ${oldName}`);
}

function findNameNode(compiler: Compiler, sourceFile: ts.SourceFile, oldName: string): ts.Node {
    const moduleSymbol = compiler.checker.getSymbolAtLocation(sourceFile)!;
    for (const exported of compiler.checker.getExportsOfModule(moduleSymbol)) {
        const nameNode = compiler.typescript.getNameOfDeclaration(exported.declarations![0]);
        const isOldName = nameNode?.getText() === oldName;
        if (isOldName)
            return nameNode!;
    }
    throw new Error(`${sourceFile.fileName} has no declaration with the name ${oldName}`);
}

// A second declaration of the new name would break the module.
function validateNewNameIsFree(compiler: Compiler, sourceFile: ts.SourceFile, newName: string): void {
    const meaning = compiler.typescript.SymbolFlags.Value | compiler.typescript.SymbolFlags.Alias;
    for (const symbol of compiler.checker.getSymbolsInScope(sourceFile, meaning)) {
        const isNewName = symbol.name === newName;
        if (!isNewName)
            continue;
        const isDeclaredHere = symbol.declarations?.[0].getSourceFile() === sourceFile;
        if (isDeclaredHere)
            throw new RefusedRenameError(`${sourceFile.fileName} already has the name ${newName}`);
    }
}

function findRenameSpots(repoRoot: string, filePath: string, oldName: string, newName: string): { typescript: typeof ts; program: ts.Program; spots: readonly ts.RenameLocation[] } {
    const { typescript, program: optionsProgram } = loadSourceProgram([]);
    const service = createRepoLanguageService(typescript, optionsProgram.getCompilerOptions(), repoRoot);
    const program = service.getProgram()!;
    const sourceFile = program.getSourceFile(filePath);
    if (sourceFile === undefined)
        throw new Error(`The repo ${repoRoot} does not list ${filePath}`);
    const compiler: Compiler = { typescript, checker: program.getTypeChecker() };
    validateExportedFunction(compiler, sourceFile, oldName);
    validateNewNameIsFree(compiler, sourceFile, newName);
    const position = findNameNode(compiler, sourceFile, oldName).getStart();
    // false: with true, TypeScript keeps the old name in `export { name }` and does not follow the importers.
    return { typescript, program, spots: service.findRenameLocations(sourceFile.fileName, position, false, false, { providePrefixAndSuffixTextForRename: false })! };
}

export function validateNameShape(filePath: string, newName: string): void {
    // const isPython = filePath.endsWith(".py");
    // // a Python name may start with underscores
    // validateNewName(isPython ? newName.replace(/^_+/, "") : newName);
    // The Python rule strips the leading underscores itself.
    validateNewName(filePath, newName);
}

// Each refusal that the rename of this one name can give, with no file change.
export function validateRename(repoRoot: string, filePath: string, oldName: string, newName: string): void {
    validateNameShape(filePath, newName);
    if (filePath.endsWith(".py"))
        validatePythonRename(repoRoot, filePath, oldName, newName);
    else
        findRenameSpots(repoRoot, filePath, oldName, newName);
}

export function renameExportedFunction(repoRoot: string, filePath: string, oldName: string, newName: string): RenameReport {
    // validateNewName(newName);
    const isPython = filePath.endsWith(".py");
    // // a Python name may start with underscores
    // validateNewName(isPython ? newName.replace(/^_+/, "") : newName);
    validateNameShape(filePath, newName);
    if (isPython)
        return renamePythonFunction(repoRoot, filePath, oldName, newName);
    const { typescript, program, spots } = findRenameSpots(repoRoot, filePath, oldName, newName);
    const changedFiles = writeRenamedFiles(typescript, program, spots, oldName, newName);
    return { changedFiles, leftoverLines: listOldNameLines(repoRoot, oldName) };
}

function renameFromArguments(): void {
    const [fileArgument, oldName, newName] = process.argv.slice(2);
    const repoRoot = readGitLines(process.cwd(), ["rev-parse", "--show-toplevel"])[0];
    const filePath = realpathSync.native(resolve(fileArgument));
    const { changedFiles, leftoverLines } = renameExportedFunction(repoRoot, filePath, oldName, newName);
    for (const line of leftoverLines)
        console.log(line);
    console.log(JSON.stringify({ changedFiles, leftoverLines: leftoverLines.length }));
}

function main(): void {
    try {
        renameFromArguments();
    }
    catch (error) {
        const isRefusal = error instanceof RefusedRenameError;
        if (!isRefusal)
            throw error;
        console.error(error.message);
        process.exitCode = 1;
    }
}

if (import.meta.main) {
    main();
}
