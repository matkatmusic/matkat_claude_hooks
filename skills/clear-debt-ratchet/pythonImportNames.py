import ast
from pathlib import Path


def listImportStatements(tree: ast.Module) -> list[ast.Import | ast.ImportFrom]:
    statements = []
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            statements.append(node)
    return statements


def listModuleNames(
    statement: ast.Import | ast.ImportFrom,
) -> list[tuple[str, list[str]]]:
    # each entry: the full dotted name, and the parts that can name a renamed file
    moduleNames = []
    prefix = ""
    if isinstance(statement, ast.ImportFrom):
        if statement.module is not None:
            prefix = f"{statement.module}."
            moduleNames.append((statement.module, statement.module.split(".")))
    for alias in statement.names:
        checkedParts = [alias.name]
        if isinstance(statement, ast.Import):
            checkedParts = alias.name.split(".")
        moduleNames.append((prefix + alias.name, checkedParts))
    return moduleNames


def listOldStems(renames: dict[str, str]) -> set[str]:
    oldStems = set()
    for oldPath in renames:
        isPython = oldPath.endswith(".py")
        if isPython:
            oldStems.add(Path(oldPath).stem)
    return oldStems
