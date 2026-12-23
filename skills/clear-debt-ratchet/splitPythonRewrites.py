import ast
from pathlib import Path

# from pythonImportEdits import applyEdits, formatEdit, listLineStarts
from pythonImportEdits import applyEdits, formatEdit, formatRenamedModule, listLineStarts
# from pythonProviders import findResolvedModule, listModuleBindings, listModuleParts
from pythonProviders import findResolvedModule, listImportedModules, listModuleBindings, listModuleParts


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


def formatPartImport(
    statement: ast.Import | ast.ImportFrom, alias: ast.alias, newStem: str
) -> tuple[str, str]:
    # the text that stands for the part file, and the import that binds it
    if isinstance(statement, ast.ImportFrom):
        partImport = ast.ImportFrom(statement.module, [ast.alias(newStem)], statement.level)
        return newStem, ast.unparse(partImport)
    newName = formatRenamedModule(alias.name, newStem)
    if alias.asname is None:
        return newName, f"import {newName}"
    package = newName.rpartition(".")[0]
    if package:
        return newStem, f"from {package} import {newStem}"
    return newStem, f"import {newStem}"


def listModuleReads(tree: ast.Module, boundText: str, movedNames: set) -> list[ast.Attribute]:
    reads = []
    for node in ast.walk(tree):
        isAttribute = isinstance(node, ast.Attribute)
        if isAttribute and isinstance(node.ctx, ast.Load):
            isModuleText = ast.unparse(node.value) == boundText
            if isModuleText and node.attr in movedNames:
                reads.append(node)
    return reads


def listModuleBinders(tree: ast.Module, path: Path, oldPath: Path) -> list[tuple]:
    # each import that loads the cut file: statement, alias and bound text
    binders = []
    for statement in ast.walk(tree):
        isImport = isinstance(statement, (ast.Import, ast.ImportFrom))
        if not isImport:
            continue
        for alias, module in zip(statement.names, listImportedModules(statement)):
            boundText, parts, level = module
            if findResolvedModule(parts, level, path) == oldPath:
                binders.append((statement, alias, boundText))
    return binders


def listBinderEdits(
    importer: tuple, binder: tuple, newStem: str, movedNames: set
) -> list[tuple[int, int, bytes]]:
    _, sourceBytes, tree = importer
    statement, alias, boundText = binder
    reads = listModuleReads(tree, boundText, movedNames)
    if not reads:
        return []
    lineStarts = listLineStarts(sourceBytes)
    partText, partImport = formatPartImport(statement, alias, newStem)
    edits = []
    for read in reads:
        edits.append(formatEdit(lineStarts, read.value, partText))
    edits.append(formatAddedImport(sourceBytes, statement, partImport))
    return edits


def formatAddedImport(
    sourceBytes: bytes, statement: ast.stmt, partImport: str
) -> tuple[int, int, bytes]:
    # the new import goes right after the one that binds the cut file, with its indent
    lineStarts = listLineStarts(sourceBytes)
    start, end, _ = formatEdit(lineStarts, statement, "")
    separator = findSeparator(sourceBytes, lineStarts[statement.lineno - 1], start)
    return end, end, (separator + partImport).encode("utf-8")


def listCallerEdits(
    importer: tuple, oldPath: Path, newStem: str, movedNames: set
) -> list[tuple[int, int, bytes]]:
    # "mod.name" reads of a moved name read the part file instead
    path, _, tree = importer
    edits = []
    for binder in listModuleBinders(tree, path, oldPath):
        edits.extend(listBinderEdits(importer, binder, newStem, movedNames))
    return edits


def listStatementEdits(
    sourceBytes: bytes, statements: list, newStem: str, movedNames: set
) -> list[tuple[int, int, bytes]]:
    edits = []
    for statement in statements:
        isUntouched = listImportedNames(statement).isdisjoint(movedNames)
        if not isUntouched:
            edit = formatImporterEdit(sourceBytes, statement, newStem, movedNames)
            edits.append(edit)
    return edits


def formatImporter(
    sourceBytes: bytes, statements: list, newStem: str, movedNames: set
) -> bytes:
    edits = listStatementEdits(sourceBytes, statements, newStem, movedNames)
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
        # newBytes = formatImporter(sourceBytes, statements, newPath.stem, movedNames)
        edits = listStatementEdits(sourceBytes, statements, newPath.stem, movedNames)
        edits += listCallerEdits((path, sourceBytes, tree), oldPath, newPath.stem, movedNames)
        newBytes = applyEdits(sourceBytes, edits)
        if newBytes != sourceBytes:
            newSources[path] = newBytes
    return newSources, takenNames
