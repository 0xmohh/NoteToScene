# NoteToScene

A skill for [Claude Code](https://claude.com/claude-code) and [Codex](https://developers.openai.com/codex) that turns a file of study notes into a full-coverage 3D lesson video.

Give it a module's notes (HTML, PDF or Markdown) and it produces:

- **A silent MP4 video** with 3D voxel scenes and built-in captions.
- **A narrated MP4 video** in which a teacher voice explains every point and the scenes follow the voice line by line.
- **A PDF of the slides**, one page per scene, with every point shown and selectable text.
- **Timed scripts** (`.md`) and captions (`.srt`).

Behind the videos are a scene plan that covers every point in the notes, with a coverage audit that shows where each section landed, and a teacher narration: a hook for every scene, and a plain explanation with a concrete example for every point.

Everything runs on your own computer by default. At the start it asks which voice should read the narration, with four choices:

- **Kokoro (default)** — a warm AI voice from [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) running locally: free, unlimited, nothing leaves the machine.
- **Windows built-in (SAPI)** — the Microsoft David / Zira voices: fully local, no install, plainest sound.
- **ElevenLabs** — the most natural voice, through the [ElevenLabs](https://elevenlabs.io) API: paid, needs an `ELEVENLABS_API_KEY`, and the narration text is sent to their servers.
- **Claude's voice** — no MP4; the lesson becomes a claude.ai page that speaks live in Claude's own voice (Claude Code only, needs Node). Plays only inside Claude's page in a browser.

An optional Microsoft neural voice through edge-tts is also available, and voices the Arabic narration.

## Prerequisites (Windows)

Install these in order, in PowerShell:

| # | What | Install |
|---|---|---|
| 1 | **Claude Code** (needs a Claude subscription) **or Codex** (needs a ChatGPT plan or OpenAI key) | Claude Code: `irm https://claude.ai/install.ps1 \| iex`<br>Codex: `npm install -g @openai/codex` (needs Node) |
| 2 | Bun | `irm bun.sh/install.ps1 \| iex` |
| 3 | ffmpeg | `winget install Gyan.FFmpeg` |
| 4 | Python | `winget install Python.Python.3.12` |
| 5 | uv | `python -m pip install --user uv` |

Close and reopen the terminal after steps 3 and 4.

## Install with one prompt (recommended)

Open a fresh Claude Code or Codex session on your Windows machine and paste this. It detects your home directory, harness and GPU, fetches the skill, installs every tool, and verifies — no edits needed:

```
Install the NoteToScene skill and all its tools on this Windows machine, end to end, then prove it works.

1. Detect my setup yourself: my home directory ($HOME), whether this is Claude Code or Codex,
   and whether I have an NVIDIA GPU (run `nvidia-smi`; "not found" means no NVIDIA card).

2. Get the skill files:
   git clone https://github.com/0xmohh/NoteToScene.git into a temp folder.
   If git isn't installed, download
   https://github.com/0xmohh/NoteToScene/archive/refs/heads/main.zip and extract it.
   Copy the inner `NoteToScene` folder into my skills directory:
   - Claude Code: $HOME/.claude/skills/NoteToScene
   - Codex:       $HOME/.codex/skills/NoteToScene

3. Read that folder's Setup.md and install everything it lists, in order: Bun, ffmpeg, Python,
   uv (if missing), playwright-core (`bun install` in Tools), Playwright Chromium, and the voice
   environment at $HOME/.notetoscene-tts (Kokoro, soundfile, edge-tts, the spaCy model).
   Torch: if I have an NVIDIA GPU install the cu124 torch 2.6.0 build; otherwise keep the CPU torch.

4. Verify with the proof commands in Setup.md section 5 and report what passed and what failed.
   Ask me before any single download larger than ~1 GB. Don't make a lesson yet — just install and verify.
   If this is Codex, assume network access and long-running commands are allowed.
```

## Install manually

The other way: do the same steps yourself instead of pasting the prompt above.


1. Copy the `NoteToScene` folder from this repo to:
   - Claude Code: `C:\Users\<you>\.claude\skills\NoteToScene`
   - Codex: `C:\Users\<you>\.codex\skills\NoteToScene`
2. Open Claude Code or Codex and say: *"Set up the NoteToScene skill using its Setup.md"*.

The assistant then installs the rest, which takes 15–30 minutes:

- playwright-core: `cd <skill folder>/Tools && ~/.bun/bin/bun install`
- Chromium: `~/.bun/bin/bunx playwright install chromium`
- The voice (Kokoro, edge-tts and the spaCy model): the three commands in [`Setup.md`](NoteToScene/Setup.md), section "Voice".

Without an NVIDIA card (for example an Intel Core Ultra laptop), skip the `cu124` torch step and keep the CPU build of torch.

In Codex, allow network access and long-running commands: the installs need the network, and a render runs for a long time.

## Use

- Claude Code: `/NoteToScene C:\path\to\your_notes.html`
- Codex: `$NoteToScene C:\path\to\your_notes.html`, or ask *"make a lesson video from C:\path\to\your_notes.html"*

It asks two questions first: does the computer have a graphics card or built-in graphics, and which voice should read the narration? It then checks the hardware, renders a short test clip and tells you how long the videos will take before it starts. The finished MP4 files and the slides PDF are saved to your Downloads folder.

To get only the PDF, without rendering a video, ask for *"just the slides"*.

## Notes

- **Without a usable GPU, NoteToScene falls back to the CPU, and that is much slower.** A full lesson can take several hours to render and voice, and the skill tells you its estimate before it starts.
- An internet connection is needed while rendering, because the 3D engine (three.js) and the fonts load from the web.
- Kokoro and the Windows SAPI voices keep everything on your computer. edge-tts sends the narration text to Microsoft's speech service, and ElevenLabs sends it to theirs (and needs an `ELEVENLABS_API_KEY`). The ElevenLabs free tier covers only about 10 minutes of audio a month — one lesson runs over that.
- Claude Code only: it can also make a claude.ai page narrated live in a Claude voice (needs Node).
- Tested on Windows 11 with Claude Code. It is written for Codex too, but has not been tested there.

## License

[MIT](LICENSE)
