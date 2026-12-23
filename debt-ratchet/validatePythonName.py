"""Asks the Python debt rule about one function name. Prints {"isFlagged": bool}."""

import ast
import json
import sys

from pythonFunctionRules import isFlaggedName


def main() -> None:
    request = json.load(sys.stdin)
    # a new name has no decorator yet, so the node holds none
    isFlagged = isFlaggedName(request["name"], ast.Pass(), request)
    json.dump({"isFlagged": bool(isFlagged)}, sys.stdout)


if __name__ == "__main__":
    main()
