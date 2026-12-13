import json
import keyword
import sys


def main() -> None:
    sys.stdin.read()
    reservedNames = []
    reservedNames.extend(keyword.kwlist)
    reservedNames.extend(sys.stdlib_module_names)
    print(json.dumps(reservedNames))


if __name__ == "__main__":
    main()
