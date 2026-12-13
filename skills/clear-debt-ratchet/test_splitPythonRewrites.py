import ast

from splitPythonRewrites import formatImporter


def test_only_the_moved_name_reads_from_the_new_module():
    sourceBytes = b"from pkg.mod import first, last as end\n"
    statements = ast.parse(sourceBytes).body
    newBytes = formatImporter(sourceBytes, statements, "modPart2", {"last"})
    expected = b"from pkg.mod import first\nfrom pkg.modPart2 import last as end\n"
    assert newBytes == expected
