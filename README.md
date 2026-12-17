# NoteToScene

A [Claude Code](https://claude.com/claude-code) skill that turns a file of study notes into a full 3D lesson video.

Give it a module's notes (HTML, PDF or Markdown) and it produces:

- **A scene plan that covers every point** in the notes, with a coverage audit that shows where each section landed.
- **A teacher narration**: a hook for every scene, and a plain explanation with a concrete example for every point.
- **A silent MP4** with 3D voxel scenes and built-in captions.
- **A narrated MP4** in which the scenes follow the voice line by line.
- **Timed scripts** (`.md`) and captions (`.srt`).

Everything runs on your own computer. The voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) running locally, with an optional Microsoft neural voice through edge-tts.

## Prerequisites (Windows)

Install these in order, in PowerShell:

| # | What | Install |
|---|---|---|
| 1 | Git for Windows | `winget install Git.Git` |
| 2 | Claude Code (needs a Claude subscription) | `irm https://claude.ai/install.ps1 \| iex` |
| 3 | Bun | `irm bun.sh/install.ps1 \| iex` |
| 4 | ffmpeg | `winget install Gyan.FFmpeg` |
| 5 | Python | `winget install Python.Python.3.12` |
| 6 | uv | `python -m pip install --user uv` |

Close and reopen the terminal after steps 4 and 5. Node is optional; it is needed only for the claude.ai artifact version.

## Install the skill

1. Copy the `NoteToScene` folder from this repo to `C:\Users\<you>\.claude\skills\NoteToScene`.
2. Open Claude Code and say: *"Set up the NoteToScene skill using its Setup.md"*.

Claude then installs the rest, which takes 15–30 minutes:

- playwright-core: `cd ~/.claude/skills/NoteToScene/Tools && ~/.bun/bin/bun install`
- Chromium: `~/.bun/bin/bunx playwright install chromium`
- The voice (Kokoro, edge-tts and the spaCy model): the three commands in [`Setup.md`](NoteToScene/Setup.md), section "Voice".

Without an NVIDIA card (for example an Intel Core Ultra laptop), skip the `cu124` torch step and keep the CPU build of torch.

## Use

In Claude Code:

```
/NoteToScene C:\path\to\your_notes.html
```

It asks one question first: does the computer have a graphics card or built-in graphics? It then checks the hardware, renders a short test clip and tells you how long the videos will take before it starts. The finished files are saved to your Downloads folder.

## Speed

These are times for a 40-minute lesson.

| Machine | Silent video render |
|---|---|
| NVIDIA GPU (RTX 3060 Ti) | about 15 minutes |
| Built-in GPU (Intel Core Ultra, Iris) | faster than the CPU alone; not measured |
| CPU only | about 2 hours (render at 15 fps to halve it) |

The narrated video is about twice as long as the silent one, so it takes about twice as long to render. The voice runs on the CPU unless the computer has an NVIDIA card.

## Notes

- An internet connection is needed while rendering, because the 3D engine (three.js) and the fonts load from the web.
- edge-tts sends the narration text to Microsoft's speech service. Kokoro keeps everything on your computer.
- Tested on Windows 11.
