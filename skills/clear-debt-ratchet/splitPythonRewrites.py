import ast
from pathlib import Path

from pythonImportEdits import applyEdits, formatEdit, listLineStarts
from pythonProviders import findResolvedModule, listModuleBindings, listModuleParts


def listImportedNames(statement: ast.ImportFrom) -> set[str]:
    importedNames = set()
    for alias in statement.names:
        importedNames.add(alias.name)
    return importedNames


def listOldImports(tree: ast.Module, path: Path, oldPath: Path) -> list:
    statements = []
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            module = findResolvedModule(listModuleParts(node), node.level, path)
            if module == oldPath:
                statements.append(node)
    return statements


def listNamesTakenFromOld(tree: ast.Module, path: Path, oldPath: Path) -> set[str]:
    # names that this file reads from the cut file, so their imports must stay
    takenNames = set()
    for statement in listOldImports(tree, path, oldPath):
        takenNames.update(listImportedNames(statement))
    bindings = listModuleBindings(tree, path, {oldPath})
    for node in ast.walk(tree):
        if isinstance(node, ast.Attribute):
            moduleText = ast.unparse(node.value)
            if moduleText in bindings:
                takenNames.add(node.attr)
    return takenNames


def listAliasGroups(statement: ast.ImportFrom, movedNames: set) -> tuple[list, list]:
    movedAliases, stayingAliases = [], []
    for alias in statement.names:
        if alias.name in movedNames:
            movedAliases.append(alias)
        else:
            stayingAliases.append(alias)
    return movedAliases, stayingAliases


def formatSplitImport(
    statement: ast.ImportFrom, newStem: str, movedNames: set, separator: str
) -> str:
    movedAliases, stayingAliases = listAliasGroups(statement, movedNames)
    newParts = statement.module.split(".")[:-1] + [newStem]
    moved = ast.ImportFrom(".".join(newParts), movedAliases, statement.level)
    movedText = ast.unparse(moved)
    if not stayingAliases:
        return movedText
    staying = ast.ImportFrom(statement.module, stayingAliases, statement.level)
    return ast.unparse(staying) + separator + movedText


def findSeparator(sourceBytes: bytes, lineStart: int, start: int) -> str:
    # a new line with the same indent, or '; ' after other code on the line
    before = sourceBytes[lineStart:start]
    if before.strip():
        return "; "
    return "\n" + before.decode("utf-8")


def formatImporterEdit(
    sourceBytes: bytes, statement: ast.ImportFrom, newStem: str, movedNames: set
) -> tuple[int, int, bytes]:
    lineStarts = listLineStarts(sourceBytes)
    start, end, _ = formatEdit(lineStarts, statement, "")
    separator = findSeparator(sourceBytes, lineStarts[statement.lineno - 1], start)
    newText = formatSplitImport(statement, newStem, movedNames, separator)
    return start, end, newText.encode("utf-8")


def formatImporter(
    sourceBytes: bytes, statements: list, newStem: str, movedNames: set
) -> bytes:
    edits = []
    for statement in statements:
        isUntouched = listImportedNames(statement).isdisjoint(movedNames)
        if not isUntouched:
            edit = formatImporterEdit(sourceBytes, statement, newStem, movedNames)
            edits.append(edit)
    return applyEdits(sourceBytes, edits)


def formatImporters(
    importers: list, oldPath: Path, newPath: Path, movedNames: set
) -> tuple[dict, set]:
    # the changed importers, and each name that any file reads from the cut file
    newSources = {}
    takenNames = set()
    for path, sourceBytes, tree in importers:
        takenNames.update(listNamesTakenFromOld(tree, path, oldPath))
        statements = listOldImports(tree, path, oldPath)
        newBytes = formatImporter(sourceBytes, statements, newPath.stem, movedNames)
        if newBytes != sourceBytes:
            newSources[path] = newBytes
    return newSources, takenNames
