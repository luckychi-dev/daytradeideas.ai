# Existing Chatterbox CPU host

This patch applies to the currently deployed Chatterbox Studio Turbo server.
It preserves the existing voice, authentication, configuration and UI changes.
Review the installed endpoint before applying it to a different upstream release.

```sh
python3 apply-runtime-guard.py /path/to/chatterbox-server
cd /path/to/chatterbox-server
venv/bin/python -m py_compile server.py engine.py voice_runtime.py
PYTHONPATH=. venv/bin/python /path/to/test_voice_runtime.py
```

Restart the existing service after these checks. The installer backs up the two
modified files in `runtime-backups/<UTC timestamp>/` before replacing them.
Keep the backup and restore those files if a rollback is needed.

The patch makes `/tts` a synchronous FastAPI endpoint so CPU generation runs in
the worker pool. Login and other HTTP requests can then proceed during speech.
The shared model accepts one generation at a time; overload returns HTTP 503
promptly. Streaming keeps the generation lock until its body finishes.
`torch.inference_mode()` prevents training graphs from accumulating during
Turbo generation. The reference clone and its existing condition cache remain.

The backend sends larger, configurable text chunks to reduce repeated decoder
work. Spoken mentor requests target a short natural answer without truncating
mandatory safeguards. This is still a CPU renderer, and playback starts after
the complete reply has been generated. It is not a streaming conversation.
