"""Apply the reviewed, minimal compatibility patch to an existing Chatterbox host."""

import ast
from datetime import datetime, timezone
from pathlib import Path
import shutil
import sys


def outer_awaits(node):
    if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
        return 0
    return int(isinstance(node, ast.Await)) + sum(
        outer_awaits(child) for child in ast.iter_child_nodes(node)
    )


root = Path(sys.argv[1]).resolve()
server_path = root / "server.py"
engine_path = root / "engine.py"
server = server_path.read_text()
engine = engine_path.read_text()

if "@serialized_tts\ndef custom_tts_endpoint(" not in server:
    endpoints = [
        node for node in ast.walk(ast.parse(server))
        if isinstance(node, ast.AsyncFunctionDef) and node.name == "custom_tts_endpoint"
    ]
    assert len(endpoints) == 1, "Expected one custom TTS endpoint."
    assert sum(outer_awaits(node) for node in endpoints[0].body) == 0, \
        "The endpoint contains a top-level await; inspect before changing it."
    assert server.count("async def custom_tts_endpoint(") == 1
    server = server.replace(
        "async def custom_tts_endpoint(",
        "@serialized_tts\ndef custom_tts_endpoint(", 1,
    )
    server = server.replace("import os\n", "import os\nfrom voice_runtime import serialized_tts\n", 1)

if "@torch.inference_mode()\ndef synthesize(" not in engine:
    assert engine.count("\ndef synthesize(") == 1, "Expected one inference entry point."
    engine = engine.replace(
        "\ndef synthesize(", "\n@torch.inference_mode()\ndef synthesize(", 1,
    )

ast.parse(server)
ast.parse(engine)
backup = root / "runtime-backups" / datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
backup.mkdir(parents=True, exist_ok=False)
for path, content in [(server_path, server), (engine_path, engine)]:
    shutil.copy2(path, backup / path.name)
    temporary = path.with_suffix(".py.next")
    temporary.write_text(content)
    temporary.chmod(path.stat().st_mode & 0o777)
    temporary.replace(path)
shutil.copy2(Path(__file__).with_name("voice_runtime.py"), root / "voice_runtime.py")
print(f"Applied inference-only mode and nonblocking serialized speech. Backup: {backup}")
