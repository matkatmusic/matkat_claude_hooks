import ast


def listTargets(node: ast.stmt) -> list[ast.expr]:
    if isinstance(node, ast.Assign):
        return node.targets
    if isinstance(node, ast.AnnAssign):
        if node.value is not None:
            return [node.target]
    return []


def appendValue(values: list[dict], node: ast.stmt, target: ast.expr) -> None:
    if isinstance(target, ast.Name):
        isPrivate = target.id.startswith("_")
        if not isPrivate:
            lines = {"firstLine": node.lineno, "lastLine": node.end_lineno}
            values.append({"name": target.id, **lines})


def listExportedValues(tree: ast.Module) -> list[dict]:
    values = []
    for node in tree.body:
        for target in listTargets(node):
            if not isinstance(node.value, ast.Lambda):
                appendValue(values, node, target)
    return values
