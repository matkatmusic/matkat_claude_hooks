import ast


def readLastWord(node: ast.expr) -> str:
    target = node.func if isinstance(node, ast.Call) else node
    return ast.unparse(target).rsplit(".", 1)[-1]


def isOffWord(word: str) -> bool:
    return word in (
        "skip",
        "skipif",
        "skipIf",
        "skipUnless",
        "xfail",
        "expectedFailure",
    )


def containsOffDecorator(
    node: ast.FunctionDef | ast.AsyncFunctionDef | ast.ClassDef,
) -> bool:
    for decorator in node.decorator_list:
        isOff = isOffWord(readLastWord(decorator))
        if isOff:
            return True
    return False


def isOffNode(node: ast.AST) -> bool:
    if isinstance(node, ast.Call):
        return ast.unparse(node.func) in (
            "pytest.skip",
            "pytest.xfail",
            "self.skipTest",
        )
    if isinstance(node, ast.Raise):
        if node.exc is not None:
            return readLastWord(node.exc) == "SkipTest"
    return False


def containsOffNode(statement: ast.stmt) -> bool:
    for node in ast.walk(statement):
        isOff = isOffNode(node)
        if isOff:
            return True
    return False


def containsOffMark(value: ast.expr) -> bool:
    for node in ast.walk(value):
        if isinstance(node, ast.Attribute):
            isOff = isOffWord(node.attr)
            if isOff:
                return True
    return False


def isOffSetting(statement: ast.stmt) -> bool:
    if not isinstance(statement, ast.Assign):
        return False
    for target in statement.targets:
        name = ast.unparse(target)
        if name == "pytestmark":
            return containsOffMark(statement.value)
        if name == "__test__":
            return ast.unparse(statement.value) == "False"
    return False


# A skip mark, a __test__ = False or a skip call that is not inside a def or a class.
def containsOffSwitch(statements: list[ast.stmt]) -> bool:
    for statement in statements:
        isDefinition = isinstance(statement, ast.FunctionDef | ast.AsyncFunctionDef | ast.ClassDef)
        if isDefinition:
            continue
        isSetting = isOffSetting(statement)
        if isSetting:
            return True
        isSkipped = containsOffNode(statement)
        if isSkipped:
            return True
    return False
