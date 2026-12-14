import ast


# A decorator such as mock.patch gives the arguments, so a decorated test can run.
def isArgumentRequired(node: ast.AST, boundCount: int = 0) -> bool:
    isFunction = isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
    if not isFunction:
        return False
    isPlainTest = node.name.startswith("test_") and not node.decorator_list
    if not isPlainTest:
        return False
    # The runner gives a method its self, so that argument needs no fixture.
    positional = (node.args.posonlyargs + node.args.args)[boundCount:]
    hasRequiredPositional = len(positional) > len(node.args.defaults)
    hasRequiredKeyword = None in node.args.kw_defaults
    return hasRequiredPositional or hasRequiredKeyword


def listTestClassMethods(node: ast.AST) -> list:
    if not isinstance(node, ast.ClassDef):
        return []
    if not node.name.startswith("Test"):
        return []
    return node.body


def listParameterFaults(tree: ast.Module) -> list:
    faults = []
    for node in tree.body:
        if isArgumentRequired(node):
            faults.append({"line": node.lineno, "kind": "parameter", "name": node.name})
        for method in listTestClassMethods(node):
            if isArgumentRequired(method, 1):
                name = f"{node.name}.{method.name}"
                faults.append(
                    {"line": method.lineno, "kind": "parameter", "name": name}
                )
    return faults
