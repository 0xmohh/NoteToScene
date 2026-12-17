"""Voices a NoteToScene narration locally with Kokoro-82M, using its ready-made voices (no recording needed).

Writes one clip per line into <workdir>/clips/NNN.wav (24 kHz mono), the cache voice_build.py reads, so afterwards
`python voice_build.py <lines.json> <workdir>` only lays out the timeline.

usage: <tts-venv>/Scripts/python.exe voice_kokoro.py <lines.json> <workdir> [--voice am_michael] [--speed 1.0] [--limit N]
       <tts-venv>/Scripts/python.exe voice_kokoro.py --sample <out.wav> --text "..." --voices am_michael,am_adam
  English voices, male: am_michael, am_adam, am_eric, am_liam, am_onyx, am_puck, bm_george, bm_lewis (bm = British)
                  female: af_heart, af_bella, af_nicole, bf_emma
  --speed   0.9 slower ... 1.0 normal ... 1.1 faster
"""
import argparse, json, os, subprocess

import numpy as np
import soundfile as sf
import torch
from kokoro import KPipeline

ap = argparse.ArgumentParser()
ap.add_argument("lines", nargs="?"); ap.add_argument("work", nargs="?")
ap.add_argument("--voice", default="am_michael")
ap.add_argument("--speed", type=float, default=1.0)
ap.add_argument("--limit", type=int, default=0)
ap.add_argument("--sample"); ap.add_argument("--text"); ap.add_argument("--voices")
a = ap.parse_args()

device = "cuda" if torch.cuda.is_available() else "cpu"
print("device", device, flush=True)
pipes = {}


def pipe_for(voice):
    lang = "b" if voice.startswith("b") else "a"  # British or American English
    if lang not in pipes:
        pipes[lang] = KPipeline(lang_code=lang, device=device)
    return pipes[lang]


def speak(text, voice, speed):
    parts = [audio for _, _, audio in pipe_for(voice)(text, voice=voice, speed=speed, split_pattern=r"\n+")]
    gap = np.zeros(int(24000 * 0.12), dtype=np.float32)
    out = []
    for p in parts:
        out += [np.asarray(p, dtype=np.float32), gap]
    return np.concatenate(out[:-1]) if out else np.zeros(2400, dtype=np.float32)


if a.sample:
    names = a.voices.split(",")
    pieces = []
    for v in names:
        pieces += [speak(f"Voice: {v.split('_')[1].capitalize()}.", v, a.speed), np.zeros(6000, dtype=np.float32), speak(a.text, v, a.speed), np.zeros(18000, dtype=np.float32)]
    sf.write(a.sample, np.concatenate(pieces), 24000)
    print("wrote", a.sample)
    raise SystemExit(0)

lines = json.load(open(a.lines, encoding="utf-8"))
if a.limit:
    lines = lines[: a.limit]
clips = os.path.join(a.work, "clips")
os.makedirs(clips, exist_ok=True)
for k, l in enumerate(lines):
    out = os.path.join(clips, f"{k:03d}.wav")
    if os.path.exists(out) and os.path.getsize(out) > 1000:
        continue
    raw = out + ".raw.wav"
    sf.write(raw, speak(l["text"], a.voice, a.speed), 24000)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-ac", "1", "-ar", "24000", "-sample_fmt", "s16", out], check=True)
    os.remove(raw)
    if (k + 1) % 20 == 0 or k + 1 == len(lines):
        print(f"clip {k + 1}/{len(lines)}", flush=True)
print("done", len(lines), "clips")
