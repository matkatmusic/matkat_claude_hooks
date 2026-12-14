from listPythonFunctionSpans import listFunctionSpans


def test_a_function_span_starts_at_its_first_decorator():
    source = "@cache\ndef get_one():\n    return 1\n"
    spans = listFunctionSpans(source)
    assert spans == [{"name": "get_one", "firstLine": 1, "lastLine": 3}]


def test_a_method_and_a_nested_function_each_have_a_span():
    source = (
        "class Box:\n"
        "    def get_box(self):\n"
        "        def get_inner():\n"
        "            return 1\n"
        "        return get_inner()\n"
    )
    spans = listFunctionSpans(source)
    names = []
    for span in spans:
        names.append(span["name"])
    assert sorted(names) == ["get_box", "get_inner"]
