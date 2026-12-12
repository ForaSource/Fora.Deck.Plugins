import json
import re
import subprocess
import unicodedata

from pathlib import PurePosixPath

MIB = 1024 * 1024
ID_PATTERN = r"[a-z0-9]+(?:[.-][a-z0-9]+)*"

ALLOWED = {
    ".js", ".json", ".cpp", ".c", ".h", ".hpp",
    ".cmake", ".txt", ".md", ".png", ".jpg", ".jpeg"
}


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def git(*args):
    return subprocess.check_output(["git", *args])


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f"Duplicate JSON key: {key!r}")
        result[key] = value
    return result


def valid_text(value, limit):
    return (
        isinstance(value, str)
        and bool(value.strip())
        and len(value) <= limit
        and not any(
            unicodedata.category(c) in {"Cc", "Cf", "Cs"}
            for c in value
        )
    )


packages = {}
tree = git("ls-tree", "-r", "-z", "FETCH_HEAD", "--", "plugins")

for record in tree.split(b"\0"):
    if not record:
        continue

    metadata, raw_path = record.split(b"\t", 1)
    mode, kind, oid = metadata.decode("ascii").split()
    path = raw_path.decode("utf-8")
    parts = path.split("/")

    require(mode == "100644" and kind == "blob",
            f"Forbidden Git file mode: {path!r}")

    require(len(parts) >= 3, f"Invalid path: {path!r}")
    require(all(re.fullmatch(r"[a-zA-Z0-9._-]+", p)
                and p not in {".", ".."} for p in parts),
            f"Invalid path: {path!r}")

    plugin_id = parts[1]
    require(len(plugin_id) <= 80 and
            re.fullmatch(ID_PATTERN, plugin_id),
            f"Invalid plugin ID: {plugin_id!r}")

    relative = "/".join(parts[2:])
    file = PurePosixPath(relative)

    require(relative in {"LICENSE", "manifest.json.in"}
            or file.suffix.lower() in ALLOWED,
            f"Forbidden file type: {path!r}")

    size = int(git("cat-file", "-s", oid))
    limit = 64 * 1024 if relative in {
        "manifest.json", "manifest.json.in"
    } else MIB

    require(0 < size <= limit, f"Invalid file size: {path!r}")

    data = git("cat-file", "blob", oid)

    if file.suffix.lower() not in {".png", ".jpg", ".jpeg"}:
        data.decode("utf-8", errors="strict")
        require(b"\x00" not in data, f"Binary content: {path!r}")

    package = packages.setdefault(plugin_id, {})
    require(relative.lower() not in {
        p.lower() for p in package
    }, f"Conflicting path: {path!r}")

    package[relative] = data


for plugin_id, files in packages.items():
    require(sum(map(len, files.values())) <= 8 * MIB,
            f"Package too large: {plugin_id}")

    require("README.md" in files and "LICENSE" in files,
            f"Missing documentation: {plugin_id}")

    manifests = [
        name for name in ("manifest.json", "manifest.json.in")
        if name in files
    ]

    require(len(manifests) == 1, f"Invalid manifest count: {plugin_id}")

    manifest = json.loads(
        files[manifests[0]], object_pairs_hook=unique_keys
    )

    require(isinstance(manifest, dict), "Invalid manifest")
    require(manifest.get("id") == plugin_id, "ID mismatch")
    require(valid_text(manifest.get("name"), 120), "Invalid name")
    require(valid_text(manifest.get("version"), 32), "Invalid version")
    require(type(manifest.get("api_version")) is int
            and manifest["api_version"] == 1, "Unsupported API")

    for key in ("name_ru", "theme_name", "theme_name_ru"):
        if key in manifest:
            require(valid_text(manifest[key], 120), f"Invalid {key}")

    kind = manifest.get("kind")

    if kind == "js":
        require(manifests[0] == "manifest.json", "Invalid JS manifest")
        require("main.js" in files, "Missing main.js")

    elif kind == "cpp":
        require(manifests[0] == "manifest.json.in",
                "Invalid C++ manifest")
        require("CMakeLists.txt" in files, "Missing CMakeLists.txt")
        require(manifest.get("abi") == "@foradeck_plugin_abi@",
                "Invalid ABI placeholder")

    else:
        raise SystemExit(f"Unknown plugin kind: {plugin_id}")

    print(f"Validated: {plugin_id}")

print("All plugin packages passed validation.")
