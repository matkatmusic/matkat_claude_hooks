import ast
from pathlib import Path

from pythonImports import findModuleFiles


def listModuleParts(statement: ast.ImportFrom) -> list[str]:
    if statement.module is None:
        return []
    return statement.module.split(".")


def findResolvedModule(parts: list[str], level: int, path: Path) -> Path | None:
    matches = findModuleFiles(parts, level, path)
    matchCount = len(matches)
    if matchCount == 1:
        return matches[0]
    return None


def isPassedOn(alias: ast.alias, oldName: str) -> bool:
    if alias.name == "*":
        return True
    if alias.name != oldName:
        return False
    usedName = alias.asname or alias.name
    return usedName == oldName


def isPassingName(tree: ast.Module, path: Path, providers: set, oldName: str) -> bool:
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            parts = listModuleParts(node)
            module = findResolvedModule(parts, node.level, path)
            if module not in providers:
                continue
            for alias in node.names:
                isPassed = isPassedOn(alias, oldName)
                if isPassed:
                    return True
    return False


def listProviders(importers: dict, definingPath: Path, oldName: str) -> set:
    # importers: path -> (file bytes, parsed tree)
    providers = {definingPath}
    isGrowing = True
    while isGrowing:
        isGrowing = False
        for path, (_, tree) in importers.items():
            if path in providers:
                continue
            isProvider = isPassingName(tree, path, providers, oldName)
            if isProvider:
                providers.add(path)
                isGrowing = True
    return providers


def isOldNameImported(statement: ast.ImportFrom, oldName: str) -> bool:
    for alias in statement.names:
        if alias.name == oldName:
            return True
    return False


def isUnsureImport(node: ast.AST, path: Path, providers: set, oldName: str) -> bool:
    if not isinstance(node, ast.ImportFrom):
        return False
    isImported = isOldNameImported(node, oldName)
    if not isImported:
        return False
    matches = findModuleFiles(listModuleParts(node), node.level, path)
    isOneOrNone = len(matches) < 2
    if isOneOrNone:
        return False
    isNoProvider = providers.isdisjoint(matches)
    return not isNoProvider


def listAmbiguousNotes(
    tree: ast.Module, sourceBytes: bytes, path: Path, providers: set, request: dict
) -> list[str]:
    repoRoot = Path(request["repoRoot"]).resolve()
    sourceLines = sourceBytes.splitlines()
    notes = []
    for node in ast.walk(tree):
        isUnsure = isUnsureImport(node, path, providers, request["oldName"])
        if isUnsure:
            place = f"{path.relative_to(repoRoot).as_posix()}:{node.lineno}"
            lineText = sourceLines[node.lineno - 1].decode("utf-8")
            notes.append(f"left for you: {place}: {lineText.strip()}")
    return notes


def listImportedModules(statement: ast.stmt) -> list[tuple[str, list[str], int]]:
    # each entry: the text that stands for the module, its parts, the level
    modules = []
    if isinstance(statement, ast.Import):
        for alias in statement.names:
            boundText = alias.asname or alias.name
            modules.append((boundText, alias.name.split("."), 0))
    if isinstance(statement, ast.ImportFrom):
        for alias in statement.names:
            parts = listModuleParts(statement) + [alias.name]
            modules.append((alias.asname or alias.name, parts, statement.level))
    return modules


def listModuleBindings(tree: ast.Module, path: Path, providers: set) -> set[str]:
    # the texts that stand for a provider module, as in 'binding.name'
    bindings = set()
    for node in ast.walk(tree):
        for boundText, parts, level in listImportedModules(node):
            module = findResolvedModule(parts, level, path)
            if module in providers:
                bindings.add(boundText)
    return bindings
