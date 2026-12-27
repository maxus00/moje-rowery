"""Deterministic, dependency-free release builder (Python 3)."""
from argparse import ArgumentParser
from pathlib import Path
import base64
import hashlib
import re

root = Path(__file__).parent
parser = ArgumentParser()
parser.add_argument("--output", type=Path, default=root / "Moje-rowery-pilot-v1.html")
parser.add_argument("--check", action="store_true", help="Compare without writing.")
args = parser.parse_args()
html = (root / "index.html").read_text(encoding="utf-8")
script_tag = '<script type="module" src="app.mjs"></script>'
assert html.count(script_tag) == 1, "Expected exactly one app entry"

# Strip module syntax at line beginnings, not inside labels or source text.
def embed(name):
    code = (root / name).read_text(encoding="utf-8")
    code = re.sub(r"(?m)^import [^\n]*;\n", "", code)
    code = re.sub(r"(?m)^export (?=(?:const|let|var|function|class)\b)", "", code)
    assert not re.search(r"(?m)^(?:import |export )", code), f"Unsupported static module syntax in {name}"
    assert "</script" not in code.lower(), f"Unsafe inline script delimiter in {name}"
    return code

bundle = "\n".join(embed(name) for name in ("model.mjs", "importer.mjs", "rides.mjs", "accounts-bike.mjs", "accounts-bike-bridge.mjs", "app.mjs"))
script_body = "\n" + bundle + "\n"
# Exact immutable hash for the standalone inline module. The separate source
# entry uses same-origin modules. No string eval or inline event attributes.
digest = base64.b64encode(hashlib.sha256(script_body.encode("utf-8")).digest()).decode("ascii")
policy = "script-src 'self' 'unsafe-inline'"
assert html.count(policy) == 1
out = html.replace(policy, f"script-src 'self' 'sha256-{digest}'").replace(script_tag, '<script type="module">'+script_body+'</script>')
payload = out.encode("utf-8")
if args.check:
    assert args.output.read_bytes() == payload, "Release differs from sources"
else:
    args.output.write_bytes(payload)
