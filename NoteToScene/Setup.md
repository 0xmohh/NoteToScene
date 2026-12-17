# NoteToScene setup

Built and tested on Windows 11, using the POSIX shell Claude Code provides through its Bash tool on Windows. It is written for Claude Code and Codex; it was tested in Claude Code only. `<skill-dir>` means this skill's folder: `~/.claude/skills/NoteToScene` in Claude Code, `~/.codex/skills/NoteToScene` in Codex.

## 1. What it needs

- **Claude Code** (this folder at `~/.claude/skills/NoteToScene/`) or **Codex** (this folder at `~/.codex/skills/NoteToScene/`; allow network access and long-running commands, which the installs and renders need).
- **Bun** for `build.ts` and `record.ts`: `powershell -c "irm bun.sh/install.ps1 | iex"` (installs to `~/.bun/bin/bun`). **Node** for `artifact.cjs` (only for the claude.ai artifact).
- **ffmpeg / ffprobe** on PATH: `winget install Gyan.FFmpeg`.
- **playwright-core** for the recorder: `cd <skill-dir>/Tools && ~/.bun/bin/bun install`.
- **Playwright Chromium** under `%LOCALAPPDATA%/ms-playwright/chromium-*`: `npx playwright install chromium`, or set `NOTETOSCENE_CHROME` to a Chrome executable.
- Internet at render time: the engine loads three.js from cdnjs and fonts from Google Fonts.

### Voice (only for the narrated MP4)

One Python 3.11 environment at `~/.notetoscene-tts`:

```bash
python -m pip install --user uv
python -m uv venv --python 3.11 ~/.notetoscene-tts
python -m uv pip install --python ~/.notetoscene-tts/Scripts/python.exe kokoro soundfile edge-tts "en_core_web_sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"
```

Then torch, by machine:

- **NVIDIA GPU:** `python -m uv pip install --python ~/.notetoscene-tts/Scripts/python.exe --reinstall torch==2.6.0 --index-url https://download.pytorch.org/whl/cu124`
- **CPU only:** nothing more; the plain `torch` that kokoro pulls in is the CPU build.

Without the spaCy model Kokoro stops with "No package installer found".

## 2. Laptops with built-in graphics (Intel Core Ultra, Iris Xe, AMD Radeon)

- Rendering uses the built-in GPU: the recorder draws through ANGLE Direct3D 11, which any Direct3D 11 GPU supports. Check that the `renderer` line names the Intel or AMD GPU, not SwiftShader. Expect it between the NVIDIA and CPU speeds (not measured); start with `--workers 2` or `--workers 3`, since the GPU and CPU share memory and power.
- Kokoro runs on the CPU: its GPU mode needs NVIDIA CUDA. Keep the CPU torch.
- Plug the laptop in and set Windows to best performance before a long render.

## 3. CPU-only machines

Everything works without a GPU, only slower. The recorder falls back to software rendering by itself and says so in its `renderer` line.

- Rendering: about 10 frames a second, so a 40-minute lesson at 30 fps takes about 2 hours. Pass `--fps 15` to halve that.
- Kokoro voicing: roughly 30–60 minutes for a full lesson instead of a few minutes.
- Fastest voice: edge-tts (a few minutes, needs internet, sends the narration text to Microsoft's speech service).
- Run renders in the background, and do not open the MP4 until it finishes.

## 4. Configure

Nothing to configure. Projects are created in `~/NoteToSceneProjects/<slug>/`.

## 5. Proof

After the first project is authored:

```bash
~/.bun/bin/bun <skill-dir>/Tools/build.ts check --project "$HOME/NoteToSceneProjects/<slug>"
~/.bun/bin/bun <skill-dir>/Tools/record.ts --page "$HOME/NoteToSceneProjects/<slug>/page.html" --stills 10 --stills-dir "$HOME/NoteToSceneProjects/<slug>/stills"
```
The first prints `ok: N scenes, M points, silent mm:ss, narration ~X min`; the second prints `duration …` and writes `stills/at-10.png`. `--project` must be an absolute path.
