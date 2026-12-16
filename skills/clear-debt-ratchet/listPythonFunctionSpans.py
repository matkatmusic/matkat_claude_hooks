import ast
import json
import sys


def buildSpan(node: ast.FunctionDef | ast.AsyncFunctionDef) -> dict:
    firstLine = node.lineno
    for decorator in node.decorator_list:
        firstLine = min(firstLine, decorator.lineno)
    return {"name": node.name, "firstLine": firstLine, "lastLine": node.end_lineno}


def listFunctionSpans(source: str) -> list[dict]:
    spans = []
    for node in ast.walk(ast.parse(source)):
        isFunction = isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)
        if isFunction:
            spans.append(buildSpan(node))
    return spans


def main() -> None:
    request = json.load(sys.stdin)
    json.dump(listFunctionSpans(request["source"]), sys.stdout)


if __name__ == "__main__":
    main()
