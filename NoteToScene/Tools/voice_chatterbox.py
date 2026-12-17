"""Voices a NoteToScene narration locally with Chatterbox (Resemble AI) in a cloned voice.

Writes one clip per line into <workdir>/clips/NNN.wav (24 kHz mono), the same cache voice_build.py reads,
so afterwards `python voice_build.py <lines.json> <workdir>` only lays out the timeline (it fetches nothing
for clips that already exist).

usage: <tts-venv>/Scripts/python.exe voice_chatterbox.py <lines.json> <workdir> [--ref <voice.wav>]
         [--lang en|ar] [--exaggeration 0.5] [--cfg 0.5] [--limit N]
  --ref           optional: 10-30 s of a speaker to clone (the person's own voice, or one they have consent for).
                  Without it, Chatterbox's built-in voice is used.
  --lang ar       uses the multilingual model
  --exaggeration  0.25 calm ... 0.5 natural ... 0.8 animated
  --limit N       voice only the first N lines (a quick sample)
"""
import argparse, json, os, re, subprocess

import torch
import torchaudio

ap = argparse.ArgumentParser()
ap.add_argument("lines"); ap.add_argument("work")
ap.add_argument("--ref", default=None)
ap.add_argument("--lang", default="en")
ap.add_argument("--exaggeration", type=float, default=0.5)
ap.add_argument("--cfg", type=float, default=0.5)
ap.add_argument("--limit", type=int, default=0)
a = ap.parse_args()

if a.ref and not os.path.exists(a.ref):
    raise SystemExit(f"reference voice not found: {a.ref}")
device = "cuda" if torch.cuda.is_available() else "cpu"
print("device", device, flush=True)

if a.lang == "en":
    from chatterbox.tts import ChatterboxTTS
    model = ChatterboxTTS.from_pretrained(device=device)
    gen = lambda t: model.generate(t, exaggeration=a.exaggeration, cfg_weight=a.cfg, **({"audio_prompt_path": a.ref} if a.ref else {}))
else:
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    model = ChatterboxMultilingualTTS.from_pretrained(device=device)
    gen = lambda t: model.generate(t, language_id=a.lang, exaggeration=a.exaggeration, cfg_weight=a.cfg, **({"audio_prompt_path": a.ref} if a.ref else {}))

lines = json.load(open(a.lines, encoding="utf-8"))
if a.limit:
    lines = lines[: a.limit]
clips = os.path.join(a.work, "clips")
os.makedirs(clips, exist_ok=True)


def chunks(text, limit=260):
    """Sentences grouped up to ~limit characters: the model stays steady on short inputs."""
    parts, cur = [], ""
    for s in re.split(r"(?<=[.!?؟])\s+", text.strip()):
        if cur and len(cur) + len(s) + 1 > limit:
            parts.append(cur); cur = s
        else:
            cur = (cur + " " + s).strip()
    if cur:
        parts.append(cur)
    return parts


gap = torch.zeros(1, int(model.sr * 0.18))
for k, l in enumerate(lines):
    out = os.path.join(clips, f"{k:03d}.wav")
    if os.path.exists(out) and os.path.getsize(out) > 1000:
        continue
    pieces = []
    for c in chunks(l["text"]):
        with torch.inference_mode():
            w = gen(c).cpu()
        pieces += [w, gap]
    raw = out + ".raw.wav"
    torchaudio.save(raw, torch.cat(pieces[:-1], dim=1), model.sr)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-ac", "1", "-ar", "24000", "-sample_fmt", "s16", out], check=True)
    os.remove(raw)
    print(f"clip {k + 1}/{len(lines)}", flush=True)
print("done", len(lines), "clips")
