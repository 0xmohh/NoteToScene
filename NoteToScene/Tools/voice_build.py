"""Builds the narration for a NoteToScene lesson with a Microsoft neural voice (edge-tts).

1. Speaks every teacher line to its own clip (cached, so a rerun only fetches missing clips).
2. Measures each clip and lays out the timeline: a scene's hook starts 0.3 s in, each point
   starts 0.5 s after the previous clip ends, and a scene ends 1.0 s after its last clip.
3. Writes timing.json (for the video page), narration.wav (one track) and captions.srt.
usage: python voice_build.py <lines.json> <workdir> [voice]   (needs: pip install --user edge-tts; ffmpeg on PATH)
"""
import asyncio, json, os, subprocess, sys, wave

import edge_tts

LINES, WORK = sys.argv[1], sys.argv[2]
VOICE = sys.argv[3] if len(sys.argv) > 3 else "en-US-AndrewNeural"
RATE = 24000
os.makedirs(os.path.join(WORK, "clips"), exist_ok=True)
lines = json.load(open(LINES, encoding="utf-8"))


def clip_path(k, ext):
    return os.path.join(WORK, "clips", f"{k:03d}.{ext}")


async def speak(k, text, sem):
    mp3, wav = clip_path(k, "mp3"), clip_path(k, "wav")
    if os.path.exists(wav) and os.path.getsize(wav) > 1000:
        return
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(text, VOICE, rate="-4%").save(mp3)
                break
            except Exception as e:  # transient network errors: retry with backoff
                if attempt == 3:
                    raise
                await asyncio.sleep(2 + attempt * 3)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-ac", "1", "-ar", str(RATE), "-sample_fmt", "s16", wav], check=True)
    print(f"clip {k + 1}/{len(lines)}", flush=True)


async def main():
    sem = asyncio.Semaphore(4)
    await asyncio.gather(*(speak(k, l["text"], sem) for k, l in enumerate(lines)))

asyncio.run(main())

# durations
for k, l in enumerate(lines):
    with wave.open(clip_path(k, "wav"), "rb") as w:
        l["dur"] = w.getnframes() / w.getframerate()

# timeline: same rule the page uses
scenes = {}
for k, l in enumerate(lines):
    scenes.setdefault(l["scene"], []).append(k)
timing, T, placed = [], 0.0, []
for i in sorted(scenes):
    ks = scenes[i]
    hook = lines[ks[0]]
    a = T
    placed.append((a + 0.3, ks[0]))
    t = 0.3 + hook["dur"] + 0.5
    pts = []
    for k in ks[1:]:
        placed.append((a + t, k))
        pts.append(round(t, 3))
        t += lines[k]["dur"] + 0.5
    length = t - 0.5 + 1.0
    timing.append({"h": round(hook["dur"], 3), "bt": pts, "len": round(length, 3)})
    T += length
json.dump(timing, open(os.path.join(WORK, "timing.json"), "w"))

# one narration track
total = int((T + 1) * RATE)
buf = bytearray(total * 2)
for start, k in placed:
    with wave.open(clip_path(k, "wav"), "rb") as w:
        data = w.readframes(w.getnframes())
    off = int(start * RATE) * 2
    buf[off:off + len(data)] = data[: max(0, len(buf) - off)]
with wave.open(os.path.join(WORK, "narration.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(bytes(buf))


# captions: each clip split into short chunks, timed by word share
def stamp(x):
    ms = int(round(x * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


cues = []
for start, k in placed:
    words = lines[k]["text"].split()
    chunks, cur = [], []
    for wd in words:
        cur.append(wd)
        if len(cur) >= 12 or (wd[-1:] in ".?!" and len(cur) >= 6):
            chunks.append(cur); cur = []
    if cur:
        chunks.append(cur)
    n = sum(len(c) for c in chunks); t0 = start
    for c in chunks:
        d = lines[k]["dur"] * len(c) / n
        cues.append((t0, t0 + d - 0.02, " ".join(c))); t0 += d
with open(os.path.join(WORK, "captions.srt"), "w", encoding="utf-8") as f:
    for n, (a, b, txt) in enumerate(cues, 1):
        f.write(f"{n}\n{stamp(a)} --> {stamp(b)}\n{txt}\n\n")
print(f"done: {len(lines)} clips, video length {T / 60:.1f} min, {len(cues)} captions")
