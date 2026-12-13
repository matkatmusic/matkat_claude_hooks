import ast
import json
import sys

from pythonTestSwitches import containsOffDecorator, containsOffNode, containsOffSwitch


# def listFunctionTestNames(statements: list[ast.stmt]) -> list[dict]:
#     names = []
#     for statement in statements:
#         if isinstance(statement, ast.FunctionDef | ast.AsyncFunctionDef):
#             isTest = statement.name.startswith("test_")
#             if isTest:
#                 names.append({"name": statement.name, "line": statement.lineno})
#     return names
#
#
# def listClassTestNames(classNode: ast.ClassDef) -> list[dict]:
#     names = []
#     for method in listFunctionTestNames(classNode.body):
#         title = f"{classNode.name}.{method['name']}"
#         names.append({"name": title, "line": method["line"]})
#     return names
#
#
# def listTestNames(text: str) -> list[dict]:
#     source = text.removeprefix("\N{BYTE ORDER MARK}")
#     tree = ast.parse(source)
#     names = listFunctionTestNames(tree.body)
#     for statement in tree.body:
#         if isinstance(statement, ast.ClassDef):
#             names.extend(listClassTestNames(statement))
#     return names


def createTestEntry(name: str, line: int, isOff: bool) -> dict:
    entry = {"name": name, "line": line}
    if isOff:
        entry["isOff"] = True
    return entry


def listFunctionTestNames(
    statements: list[ast.stmt], prefix: str, isGroupOff: bool
) -> list[dict]:
    names = []
    for statement in statements:
        if isinstance(statement, ast.FunctionDef | ast.AsyncFunctionDef):
            isTest = statement.name.startswith(prefix)
            if isTest:
                isOff = (
                    isGroupOff
                    or containsOffDecorator(statement)
                    or containsOffNode(statement)
                )
                names.append(createTestEntry(statement.name, statement.lineno, isOff))
    return names


def listClassTestNames(classNode: ast.ClassDef, isModuleOff: bool) -> list[dict]:
    isClassOff = (
        isModuleOff
        or containsOffDecorator(classNode)
        or containsOffSwitch(classNode.body)
    )
    names = []
    for method in listFunctionTestNames(classNode.body, "test", isClassOff):
        method["name"] = f"{classNode.name}.{method['name']}"
        names.append(method)
    return names


def listTestNames(text: str) -> list[dict]:
    source = text.removeprefix("\N{BYTE ORDER MARK}")
    tree = ast.parse(source)
    isModuleOff = containsOffSwitch(tree.body)
    names = listFunctionTestNames(tree.body, "test_", isModuleOff)
    for statement in tree.body:
        if isinstance(statement, ast.ClassDef):
            names.extend(listClassTestNames(statement, isModuleOff))
    return names


def main() -> None:
    requestText = sys.stdin.read()
    request = json.loads(requestText)
    testNames = {}
    for path, text in request["texts"].items():
        testNames[path] = listTestNames(text)
    output = json.dumps(testNames)
    sys.stdout.write(output)


if __name__ == "__main__":
    main()
