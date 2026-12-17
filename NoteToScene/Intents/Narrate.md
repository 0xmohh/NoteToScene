# Narrate

The voiced lesson: `~/Downloads/<Name>_narrated_lesson.mp4`. A neural voice reads the full teacher narration, and the scenes follow the voice line by line. It has caption chunks of the spoken words, and `teacher_script.md` sits beside it.

## Ideal State

- English narration is voiced locally with Kokoro `am_michael` by default. When edge-tts is used instead (Arabic, or Kokoro unavailable), the person agreed that narration text goes to Microsoft's speech service before the first clip was generated.
- When Kokoro is missing or fails (no `~/.notetoscene-tts` venv, or `voice_kokoro.py` errors), the assistant **notifies the person it failed and stops** — it never silently sends the narration to a cloud voice in its place. It then asks one two-way question: **install Kokoro**, or **use the Windows voice (SAPI) instead**.
  - **Install Kokoro:** the assistant runs the install itself (the Setup.md "Voice" commands) once the person says go — it does not hand them commands to run by hand. It asks first, every time, because the download is large (~2–5 GB, 15–30 min) and slow; it never starts the install without that go-ahead. After it finishes, it voices with Kokoro.
  - **Windows voice:** it voices right away with `voice_sapi.py` (local, instant, no install, no key).
  - edge-tts and ElevenLabs are not in this prompt, because both send the narration text off the machine; offer them only if the person asks, or for Arabic (edge-tts). ElevenLabs also fails this way with no `ELEVENLABS_API_KEY`, and gets the same notify-and-ask, never a silent swap.
- Every line of `teach.js` has a clip. `voice/timing.json`, `voice/narration.wav` and `voice/captions.srt` exist, and `narrated.html` reports a `duration` within 1.5 s of `narration.wav`.
- The finished MP4 has video, AAC audio and `mov_text` subtitle tracks. A sampled 8-second window has speech-level volume (mean above -35 dB), and a mid-video frame was viewed.
- The person hears which voice was used, and the narrated length.

- With the person's own voice: their recording (10–30 s, saved under `~/NoteToSceneProjects/voices/`) was converted to WAV and checked for length, and a 3-line sample was voiced with Chatterbox and played to them before the full narration was generated.

## Anti-criteria

- Never clones a voice other than the person's own, or one they state they have consent to use.

- Never claims the video carries Claude's voice. That voice only plays live in the artifact.
- Never sends the narration to any speech service other than the one the person approved.
- Never muxes audio against a page that was rendered with the silent timing.

## Tool contract

```bash
pip install --user edge-tts                       # once
cd <skill-dir>/Tools
python voice_build.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice en-US-AndrewNeural
bun build.ts narrated --project ~/NoteToSceneProjects/<slug>
bun record.ts --page ~/NoteToSceneProjects/<slug>/narrated.html --fps 30 --out ~/NoteToSceneProjects/<slug>/voice/silent.mp4   # background
cd ~/NoteToSceneProjects/<slug>/voice && ffmpeg -v error -y -i silent.mp4 -i narration.wav -i captions.srt -map 0:v -map 1:a -map 2 -c:v copy -c:a aac -b:a 128k -c:s mov_text -metadata:s:a:0 language=eng -metadata:s:s:0 language=eng -movflags +faststart -shortest ~/Downloads/<Name>_narrated_lesson.mp4
```
**Windows built-in (SAPI, local, no key, no install):** the Microsoft David (male) / Zira (female) voices. Plainest sound, but nothing to install and nothing leaves the PC. English only. Uses the system `python` (stdlib only) with ffmpeg on PATH.
```bash
cd <skill-dir>/Tools
python voice_sapi.py --list                                                                               # installed voices
python voice_sapi.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice --voice "Microsoft David Desktop" --limit 3   # sample
python voice_sapi.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice --voice "Microsoft David Desktop"
python voice_build.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice           # timing from the cached clips
```

**ElevenLabs (API, paid cloud, most natural):** needs `ELEVENLABS_API_KEY` in the environment, and the person's agreement that narration text goes to ElevenLabs' servers (only lesson text, never personal data). The free tier is ~10 min of audio a month — one lesson exceeds it; $5 Starter ≈ 30k credits (~43 min on a standard voice, ~85 min on Flash/Turbo at 0.5 credit/char). State a length/cost estimate from the character count before a full run; the `--list` and the sample call print the cost line. Uses the system `python` (stdlib only) with ffmpeg on PATH.
```bash
cd <skill-dir>/Tools
ELEVENLABS_API_KEY=... python voice_eleven.py --list                                                       # account voices
ELEVENLABS_API_KEY=... python voice_eleven.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice --model eleven_turbo_v2_5 --limit 3   # sample + cost
ELEVENLABS_API_KEY=... python voice_eleven.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice --model eleven_turbo_v2_5
python voice_build.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice           # timing from the cached clips
```

**Claude's voice:** not a Narrate option — it has no MP4. The lesson becomes a claude.ai artifact that speaks live through the page's `tts` capability; run the **Artifact** intent (`Intents/Artifact.md`) instead. This voice plays only inside Claude's own page in a browser; it cannot be written to a file and does not play in ChatGPT or other players.

**Kokoro (local, GPU, ready-made voices, no recording):** male `am_michael` (default), `am_adam`, `am_eric`, `am_liam`, British `bm_george`, `bm_lewis`; female `af_heart`, `af_bella`. English only.
```bash
~/.notetoscene-tts/Scripts/python.exe voice_kokoro.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice --voice am_michael --limit 3   # sample first
~/.notetoscene-tts/Scripts/python.exe voice_kokoro.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice --voice am_michael
python voice_build.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice     # timing from the cached clips
```
Install once into the same environment: `python -m uv pip install --python ~/.notetoscene-tts/Scripts/python.exe kokoro soundfile "en_core_web_sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"` (without the spaCy model Kokoro stops with "No package installer found"), then, on an NVIDIA GPU only, reinstall the CUDA torch 2.6.0 build (cu124 index); on other machines keep the CPU torch (see `Setup.md`).

**Chatterbox (local, GPU), built-in voice or the person's own:** without `--ref` it uses Chatterbox's built-in voice (no recording needed). the environment is `~/.notetoscene-tts` (Python 3.11, made once with `python -m uv venv --python 3.11 ~/.notetoscene-tts` and `python -m uv pip install --python ~/.notetoscene-tts/Scripts/python.exe chatterbox-tts`).
```bash
ffmpeg -v error -y -i ~/NoteToSceneProjects/voices/me.m4a -ac 1 -ar 24000 ~/NoteToSceneProjects/voices/me.wav
~/.notetoscene-tts/Scripts/python.exe voice_chatterbox.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice --limit 3                                  # built-in voice sample
~/.notetoscene-tts/Scripts/python.exe voice_chatterbox.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice --ref ~/NoteToSceneProjects/voices/me.wav --limit 3   # own-voice sample
~/.notetoscene-tts/Scripts/python.exe voice_chatterbox.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice --ref ~/NoteToSceneProjects/voices/me.wav
python voice_build.py ~/NoteToSceneProjects/<slug>/lines.json ~/NoteToSceneProjects/<slug>/voice     # lays out timing from the cached clips; fetches nothing
```
With Chatterbox nothing leaves the PC. It adds an inaudible watermark. `--lang ar` uses the multilingual model.

`voice_build.py` caches clips in `voice/clips/`, so a rerun fetches only the missing ones. It prints `done: N clips, video length M min, K captions`. The timeline rule: a hook starts 0.3 s into its scene, each point starts 0.5 s after the previous clip, and a scene ends 1.0 s after its last clip.

### Intent-to-Flag Mapping

| User says | Argument | Effect |
|-----------|----------|--------|
| "male teacher voice" (default) | Kokoro `--voice am_michael` | local, GPU, warm |
| "Windows voice", "built-in", "free local" | `voice_sapi.py --voice "Microsoft David Desktop"` | local SAPI, no key, plain |
| "Zira", "Windows female" | `voice_sapi.py --voice "Microsoft Zira Desktop"` | local SAPI, female |
| "ElevenLabs", "best voice", "most natural" | `voice_eleven.py --model eleven_turbo_v2_5` | paid API, needs key |
| "Andrew", "edge voice" | `en-US-AndrewNeural` | edge-tts, warm, confident |
| "female voice" | `en-US-AvaNeural` or `en-US-EmmaNeural` | expressive / clear |
| "casual voice" | `en-US-BrianNeural` | approachable |
| Arabic, male (default) | `ar-SA-HamedNeural` | Saudi, Modern Standard Arabic |
| Arabic, female | `ar-SA-ZariyahNeural` | Saudi, Modern Standard Arabic |
| Arabic, Gulf alternatives | `ar-AE-HamdanNeural`, `ar-KW-FahedNeural` | Emirati, Kuwaiti |

Arabic voices read Modern Standard Arabic well; dialect words in the narration can sound off, so Arabic teacher lines are written in clear fusha.

## Output format

Path, duration, voice, tracks, the volume sample and the frame checked; unchecked parts named.
