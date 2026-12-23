import ast
from pathlib import Path

from listedFiles import readBytesOrEmpty
from pythonImports import findModuleFiles
from pythonProviders import (
    findResolvedModule,
    listImportedModules,
    listModuleBindings,
    listModuleParts,
)


def listModuleTargets(statement: ast.stmt) -> list[tuple[list[str], int]]:
    # each module that the import statement can load: its parts and level
    targets = []
    for _, parts, level in listImportedModules(statement):
        targets.append((parts, level))
    if isinstance(statement, ast.ImportFrom):
        targets.append((listModuleParts(statement), statement.level))
    return targets


def isUnsureTarget(parts: list[str], level: int, path: Path, oldPath: Path) -> bool:
    # the import can mean the cut file, but not for certain
    if not parts:
        return False
    matches = findModuleFiles(parts, level, path)
    if oldPath in matches:
        return len(matches) > 1
    if matches:
        return False
    return parts[-1] == oldPath.stem


def isUnsureStatement(node: ast.AST, path: Path, oldPath: Path) -> bool:
    if not isinstance(node, (ast.Import, ast.ImportFrom)):
        return False
    for parts, level in listModuleTargets(node):
        isUnsure = isUnsureTarget(parts, level, path, oldPath)
        if isUnsure:
            return True
    return False


def isUnsafeUse(node: ast.AST, bindings: set, stem: str, movedNames: set) -> bool:
    if isinstance(node, ast.Attribute):
        if node.attr in movedNames:
            return ast.unparse(node.value) in bindings
    if isinstance(node, ast.Constant):
        for name in movedNames:
            isPatchText = f"{stem}.{name}" in str(node.value)
            if isPatchText:
                return True
    return False


def isUnsafeStarImport(node: ast.AST, path: Path, oldPath: Path) -> bool:
    if not isinstance(node, ast.ImportFrom):
        return False
    module = findResolvedModule(listModuleParts(node), node.level, path)
    if module != oldPath:
        return False
    return node.names[0].name == "*"


def isUnsafeImporter(
    tree: ast.Module, path: Path, oldPath: Path, movedNames: set[str]
) -> bool:
    bindings = listModuleBindings(tree, path, {oldPath})
    for node in ast.walk(tree):
        isUnsafe = isUnsafeUse(node, bindings, oldPath.stem, movedNames)
        if isUnsafe:
            return True
        isStar = isUnsafeStarImport(node, path, oldPath)
        if isStar:
            return True
        isUnsure = isUnsureStatement(node, path, oldPath)
        if isUnsure:
            return True
    return False


def listImporters(filePaths: list[str], oldPath: Path) -> list:
    # each other file that names the cut module: path, bytes and tree
    importers = []
    for filePath in filePaths:
        path = Path(filePath).resolve()
        if path == oldPath:
            continue
        sourceBytes = readBytesOrEmpty(path)
        isMention = oldPath.stem.encode() in sourceBytes
        if isMention:
            tree = ast.parse(sourceBytes.decode("utf-8"))
            importers.append((path, sourceBytes, tree))
    return importers


def readImporters(
    filePaths: list[str], oldPath: Path, movedNames: set[str]
) -> list | None:
    # None: a file uses a moved function in a way the program cannot rewrite
    importers = listImporters(filePaths, oldPath)
    for path, _, tree in importers:
        isUnsafe = isUnsafeImporter(tree, path, oldPath, movedNames)
        if isUnsafe:
            return None
    return importers
