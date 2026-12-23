from pathlib import Path


# a helper can remove or move a file after the listing: empty bytes name nothing
def readBytesOrEmpty(path: Path) -> bytes:
    try:
        return path.read_bytes()
    except (FileNotFoundError, NotADirectoryError, IsADirectoryError):
        return b""
