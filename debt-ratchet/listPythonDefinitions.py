import json
import sys

from pythonFunctionRules import listClassBases, listSourceDefinitions
from pythonSource import readSourceFile


def main() -> None:
    requestText = sys.stdin.read()
    request = json.loads(requestText)
    listings = {}
    for path in request["paths"]:
        source = readSourceFile(path)
        listings[path] = {"definitions": listSourceDefinitions(source), "classes": listClassBases(source)}
    output = json.dumps(listings)
    sys.stdout.write(output)


if __name__ == "__main__":
    main()
