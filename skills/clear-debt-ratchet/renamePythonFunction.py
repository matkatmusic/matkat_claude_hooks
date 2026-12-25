import ast
import json
import re
import sys
from pathlib import Path

from pythonImportEdits import applyEdits, formatEdit, listLineStarts
from pythonNameChecks import (
    RefusedRenameError,
    validateDecorators,
    validateNewName,
    validateOldNameIsNotShadowed,
)
from pythonReferenceEdits import listReferenceEdits
from pythonScopeRename import findDefinedName, findScopeEdits
from renamePythonImporters import buildImporterSources, listDefiningStringEdits


def listBlockStatements(node: ast.stmt) -> list[ast.stmt]:
    statements = []
    if isinstance(node, (ast.If, ast.Try)):
        statements.extend(node.body + node.orelse)
    if isinstance(node, ast.Try):
        statements.extend(node.finalbody)
        for handler in node.handlers:
            statements.extend(handler.body)
    return statements


def findTopLevelFunctions(tree: ast.Module, oldName: str) -> list[ast.stmt]:
    functions = []
    workList = list(tree.body)
    while workList:
        node = workList.pop(0)
        # isFunction = isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
        # if isFunction:
        #     if node.name == oldName:
        #         functions.append(node)
        # a top-level "name = lambda" is a function too
        if findDefinedName(node) == oldName:
            functions.append(node)
        workList.extend(listBlockStatements(node))
    return functions


def listDefinitionEdits(sourceBytes: bytes, functions: list[ast.stmt], oldName: str, newName: str) -> list[tuple[int, int, bytes]]:
    lineStarts = listLineStarts(sourceBytes)
    pattern = re.compile(rb"def\s+" + re.escape(oldName.encode()))
    edits = []
    for function in functions:
        # the target of a lambda is a name use, so listReferenceEdits renames it
        if isinstance(function, ast.Assign):
            continue
        start, _, _ = formatEdit(lineStarts, function, "")
        match = pattern.search(sourceBytes, start)
        assert match is not None
        nameStart = match.end() - len(oldName.encode())
        edits.append((nameStart, match.end(), newName.encode()))
    return edits


def listDecoratorNotes(functions: list[ast.stmt], shownPath: str, oldName: str) -> list[str]:
    notes = []
    for function in functions:
        if isinstance(function, ast.Assign):
            continue
        assert isinstance(function, (ast.FunctionDef, ast.AsyncFunctionDef))
        if function.decorator_list:
            place = f"{shownPath}:{function.lineno}"
            note = f"leftover: {place}: {oldName} has a decorator."
            notes.append(f"{note} A framework can use the function name.")
    return notes


def validateDefiningFile(request: dict, source: str, tree: ast.Module, path: Path) -> list[ast.stmt]:
    oldName = request["oldName"]
    functions = findTopLevelFunctions(tree, oldName)
    if not functions:
        raise RefusedRenameError(f"{request['file']} exports no function {oldName}")
    validateNewName(request["newName"], tree, path)
    validateFoundFunctions(source, tree, path, functions, oldName)
    return functions


def validateFoundFunctions(source: str, tree: ast.Module, path: Path, functions: list, oldName: str) -> None:
    definitions = []
    skipped = []
    for function in functions:
        if isinstance(function, ast.Assign):
            skipped.extend(function.targets)
        else:
            definitions.append(function)
    validateOldNameIsNotShadowed(tree, oldName, definitions + skipped, path)
    validateDecorators(source, definitions, oldName)


def formatDefiningFile(request: dict, path: Path) -> tuple[bytes, list[str]]:
    oldName, newName = request["oldName"], request["newName"]
    source = path.read_bytes().decode("utf-8")
    tree = ast.parse(source)
    functions = validateDefiningFile(request, source, tree, path)
    sourceBytes = source.encode("utf-8")
    edits = listDefinitionEdits(sourceBytes, functions, oldName, newName)
    edits.extend(listReferenceEdits(tree, sourceBytes, oldName, newName))
    edits.extend(listDefiningStringEdits(request, path, tree, sourceBytes))
    shownPath = path.relative_to(Path(request["repoRoot"]).resolve()).as_posix()
    notes = listDecoratorNotes(functions, shownPath, oldName)
    return applyEdits(sourceBytes, edits), notes


def findPickedScopeEdits(request: dict) -> tuple[bytes, list | None]:
    sourceBytes = Path(request["file"]).read_bytes()
    tree = ast.parse(sourceBytes.decode("utf-8"))
    topLevel = findTopLevelFunctions(tree, request["oldName"])
    return sourceBytes, findScopeEdits(request, tree, sourceBytes, topLevel)


def renameFunction(request: dict) -> dict:
    definingPath = Path(request["file"]).resolve()
    sourceBytes, scopeEdits = findPickedScopeEdits(request)
    if scopeEdits is not None:
        if not request.get("isCheckOnly", False):
            definingPath.write_bytes(applyEdits(sourceBytes, scopeEdits))
        return {"changedFiles": 1, "notes": []}
    definingBytes, notes = formatDefiningFile(request, definingPath)
    newSources, importerNotes = buildImporterSources(request, definingPath)
    newSources[definingPath] = definingBytes
    notes.extend(importerNotes)
    # every check ran above, so the first write is safe
    for path, newBytes in newSources.items():
        path.write_bytes(newBytes)
    return {"changedFiles": len(newSources), "notes": notes}


def validateRequestedName(request: dict) -> dict:
    # the checks of the defining file only: no file changes
    definingPath = Path(request["file"]).resolve()
    _, scopeEdits = findPickedScopeEdits(request)
    if scopeEdits is not None:
        return {"changedFiles": 0, "notes": []}
    source = definingPath.read_bytes().decode("utf-8")
    validateDefiningFile(request, source, ast.parse(source), definingPath)
    return {"changedFiles": 0, "notes": []}


def main() -> None:
    request = json.load(sys.stdin)
    isCheckOnly = request.get("isCheckOnly", False)
    try:
        answer = validateRequestedName(request) if isCheckOnly else renameFunction(request)
    except RefusedRenameError as refusal:
        print(refusal, file=sys.stderr)
        sys.exit(3)
    json.dump(answer, sys.stdout)


if __name__ == "__main__":
    main()
