import ast
from pathlib import Path


class RefusedRenameError(ValueError):
    pass


def findBoundName(node: ast.AST) -> str | None:
    isDefinition = isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))
    if isDefinition:
        return node.name
    if isinstance(node, ast.arg):
        return node.arg
    if isinstance(node, ast.Name):
        if isinstance(node.ctx, ast.Store):
            return node.id
    return None


def validateNewName(newName: str, tree: ast.Module, path: Path) -> None:
    isName = newName.isidentifier()
    if not isName:
        raise RefusedRenameError(f"{newName} is not a Python name.")
    for node in ast.walk(tree):
        boundName = findBoundName(node)
        if isinstance(node, ast.alias):
            boundName = node.asname or node.name.split(".")[0]
        if boundName == newName:
            raise RefusedRenameError(f"{path} already has the name {newName}")


def validateOldNameIsNotShadowed(
    tree: ast.Module, oldName: str, functions: list[ast.stmt], path: Path
) -> None:
    for node in ast.walk(tree):
        if node in functions:
            continue
        boundName = findBoundName(node)
        if boundName == oldName:
            raise RefusedRenameError(
                f"{path} binds {oldName} a second time. Rename it by hand."
            )


def validateDecorators(source: str, functions: list[ast.stmt], oldName: str) -> None:
    for function in functions:
        for decorator in function.decorator_list:
            isFixture = "fixture" in ast.get_source_segment(source, decorator)
            if isFixture:
                raise RefusedRenameError(
                    f"{oldName} is a pytest fixture. Rename it by hand."
                )
