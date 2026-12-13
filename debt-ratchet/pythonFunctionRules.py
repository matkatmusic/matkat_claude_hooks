import ast
import re

from pythonSource import DebtMessage, SourceFile, buildNodeMessage


def getVerbNamePattern(functionVerbs: list[str]) -> re.Pattern[str]:
    verbs = "|".join(functionVerbs)
    return re.compile(rf"^([a-z0-9]+_)?({verbs})([A-Z0-9_]|$)")


def getDoubleUnderscorePattern() -> re.Pattern[str]:
    return re.compile(r"^__\w+__$")


def getTestNamePattern() -> re.Pattern[str]:
    return re.compile(r"^test_\w+$")


def getLastNamePart(decorator: ast.expr) -> str:
    if isinstance(decorator, ast.Name):
        return decorator.id
    if isinstance(decorator, ast.Attribute):
        return decorator.attr
    return ""


def containsPropertyDecorator(node: ast.AST, decoratorNames: list[str]) -> bool:
    for decorator in getattr(node, "decorator_list", []):
        lastName = getLastNamePart(decorator)
        if lastName in decoratorNames:
            return True
    return False


def matchAllowedPattern(name: str, patterns: list[str]) -> bool:
    for pattern in patterns:
        isMatch = re.match(pattern, name)
        if isMatch:
            return True
    return False


def isExemptName(name: str, node: ast.AST, request: dict) -> bool:
    allowedNames = request["allowedNames"]
    isDoubleUnderscore = getDoubleUnderscorePattern().match(name)
    if isDoubleUnderscore:
        return True
    if request["isTestFile"]:
        isTestName = getTestNamePattern().match(name)
        if isTestName:
            return True
    if name in allowedNames["functionNames"]:
        return True
    isPatternName = matchAllowedPattern(name, allowedNames["functionNamePatterns"])
    if isPatternName:
        return True
    return containsPropertyDecorator(node, allowedNames["propertyDecorators"])


def isFlaggedName(name: str, node: ast.AST, request: dict) -> bool:
    pattern = getVerbNamePattern(request["functionVerbs"])
    isVerbName = pattern.match(name.lstrip("_"))
    if isVerbName:
        return False
    return not isExemptName(name, node, request)


def buildNameMessage(
    source: SourceFile, node: ast.FunctionDef | ast.AsyncFunctionDef
) -> dict:
    lineText = source.lines[node.lineno - 1]
    keywordStart = lineText.index("def ", node.col_offset)
    nameStart = lineText.index(node.name, keywordStart + len("def "))
    column = nameStart + 1
    endColumn = column + len(node.name)
    message = str(DebtMessage.FunctionName)
    return {
        "line": node.lineno,
        "column": column,
        "endColumn": endColumn,
        "message": message,
    }


def listLambdaMessages(
    source: SourceFile, node: ast.Assign, request: dict
) -> list[dict]:
    if len(node.targets) != 1:
        return []
    target = node.targets[0]
    if not isinstance(target, ast.Name):
        return []
    if not isinstance(node.value, ast.Lambda):
        return []
    isFlagged = isFlaggedName(target.id, node, request)
    if not isFlagged:
        return []
    return [buildNodeMessage(source, target, DebtMessage.FunctionName)]


def listNameMessages(source: SourceFile, request: dict) -> list[dict]:
    messages = []
    for node in ast.walk(source.tree):
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
            isFlagged = isFlaggedName(node.name, node, request)
            if isFlagged:
                messages.append(buildNameMessage(source, node))
        if isinstance(node, ast.Assign):
            messages.extend(listLambdaMessages(source, node, request))
    return messages


def computeDocstringLineNumbers(node: ast.AST) -> range:
    docstring = ast.get_docstring(node)
    if docstring is None:
        return range(0)
    first = node.body[0]
    return range(first.lineno, first.end_lineno + 1)


def countFunctionLines(source: SourceFile, node: ast.AST) -> int:
    docstringLineNumbers = computeDocstringLineNumbers(node)
    lineCount = 0
    for lineNumber in range(node.lineno, node.end_lineno + 1):
        if lineNumber not in docstringLineNumbers:
            lineText = source.lines[lineNumber - 1].strip()
            isComment = lineText.startswith("#")
            if lineText:
                if not isComment:
                    lineCount += 1
    return lineCount


def listLengthMessages(source: SourceFile, request: dict) -> list[dict]:
    maxLines = request["maxFunctionLines"]
    messages = []
    for node in ast.walk(source.tree):
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
            lineCount = countFunctionLines(source, node)
            if lineCount > maxLines:
                text = DebtMessage.TooLong.format(
                    name=node.name, lineCount=lineCount, maxLines=maxLines
                )
                messages.append(buildNodeMessage(source, node, text))
    return messages
