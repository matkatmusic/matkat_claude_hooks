import ast
from pathlib import Path

from listedFiles import readBytesOrEmpty
from pythonImportEdits import applyEdits, formatEdit, listLineStarts
from pythonNameChecks import validateNewName, validateOldNameIsNotShadowed
from pythonProviders import (
    findResolvedModule,
    isPassedOn,
    listAmbiguousNotes,
    listModuleBindings,
    listModuleParts,
    listProviders,
)
from pythonReferenceEdits import listReferenceEdits


def parseImporters(request: dict, definingPath: Path) -> dict:
    importers = {}
    for filePath in request["files"]:
        path = Path(filePath).resolve()
        if path == definingPath:
            continue
        sourceBytes = readBytesOrEmpty(path)
        isMention = request["oldName"].encode() in sourceBytes
        # a star import can pass the name on without a mention of it
        isStar = b"import *" in sourceBytes
        if not isMention:
            if not isStar:
                continue
        tree = ast.parse(sourceBytes.decode("utf-8"))
        importers[path] = (sourceBytes, tree)
    return importers


def listAttributeEdits(
    tree: ast.Module, sourceBytes: bytes, bindings: set, request: dict
) -> list[tuple[int, int, bytes]]:
    lineStarts = listLineStarts(sourceBytes)
    oldName, newName = request["oldName"], request["newName"]
    edits = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Attribute):
            if node.attr != oldName:
                continue
            moduleText = ast.unparse(node.value)
            if moduleText in bindings:
                _, end, _ = formatEdit(lineStarts, node, "")
                edits.append((end - len(oldName.encode()), end, newName.encode()))
    return edits


def formatImportedName(alias: ast.alias, oldName: str, newName: str) -> str:
    if alias.asname is None:
        return newName
    if alias.asname == oldName:
        return f"{newName} as {newName}"
    return f"{newName} as {alias.asname}"


def listProviderImports(
    tree: ast.Module, path: Path, providers: set
) -> list[ast.ImportFrom]:
    statements = []
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            module = findResolvedModule(listModuleParts(node), node.level, path)
            if module in providers:
                statements.append(node)
    return statements


def listImportedNameEdits(
    statements: list[ast.ImportFrom], sourceBytes: bytes, request: dict
) -> list[tuple[int, int, bytes]]:
    lineStarts = listLineStarts(sourceBytes)
    oldName, newName = request["oldName"], request["newName"]
    edits = []
    for statement in statements:
        for alias in statement.names:
            if alias.name == oldName:
                newText = formatImportedName(alias, oldName, newName)
                edits.append(formatEdit(lineStarts, alias, newText))
    return edits


def isNameUseChanged(statements: list[ast.ImportFrom], oldName: str) -> bool:
    # true when an import binds the old name itself, so its uses change too
    for statement in statements:
        for alias in statement.names:
            isPassed = isPassedOn(alias, oldName)
            if isPassed:
                return True
    return False


def listImporterEdits(
    tree: ast.Module, sourceBytes: bytes, path: Path, providers: set, request: dict
) -> list[tuple[int, int, bytes]]:
    oldName, newName = request["oldName"], request["newName"]
    bindings = listModuleBindings(tree, path, providers)
    edits = listAttributeEdits(tree, sourceBytes, bindings, request)
    statements = listProviderImports(tree, path, providers)
    edits.extend(listImportedNameEdits(statements, sourceBytes, request))
    isNameChanged = isNameUseChanged(statements, oldName)
    if isNameChanged:
        validateOldNameIsNotShadowed(tree, oldName, [], path)
        edits.extend(listReferenceEdits(tree, sourceBytes, oldName, newName))
    return edits


def buildImporterSources(
    request: dict, definingPath: Path
) -> tuple[dict[Path, bytes], list[str]]:
    importers = parseImporters(request, definingPath)
    providers = listProviders(importers, definingPath, request["oldName"])
    newSources = {}
    notes = []
    for path, (sourceBytes, tree) in importers.items():
        notes.extend(listAmbiguousNotes(tree, sourceBytes, path, providers, request))
        edits = listImporterEdits(tree, sourceBytes, path, providers, request)
        if edits:
            validateNewName(request["newName"], tree, path)
            newSources[path] = applyEdits(sourceBytes, edits)
    return newSources, notes
