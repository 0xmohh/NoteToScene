"""Voices a NoteToScene narration with the ElevenLabs API (paid cloud voice).

Writes one clip per line into <workdir>/clips/NNN.wav (24 kHz mono), the cache voice_build.py reads, so
afterwards `python voice_build.py <lines.json> <workdir>` only lays out the timeline.

Needs an API key in the ELEVENLABS_API_KEY environment variable. The narration text is sent to ElevenLabs'
servers; the person must agree to that before this runs. Only lesson text is sent, never personal data.

usage: ELEVENLABS_API_KEY=... python voice_eleven.py <lines.json> <workdir> [--voice <id>] [--model eleven_turbo_v2_5] [--limit N]
       ELEVENLABS_API_KEY=... python voice_eleven.py --list
  Default voice id: pNInz6obpgDQGcFmaJgB (Adam, male).  --list prints the voices on the account.
  Cheapest model: eleven_turbo_v2_5 (about 1 credit per character).  Quote in dollars before a full run.
"""
import argparse, json, os, subprocess, sys, urllib.request, urllib.error

ap = argparse.ArgumentParser()
ap.add_argument("lines", nargs="?")
ap.add_argument("work", nargs="?")
ap.add_argument("--voice", default="pNInz6obpgDQGcFmaJgB")
ap.add_argument("--model", default="eleven_turbo_v2_5")
ap.add_argument("--limit", type=int, default=0)
ap.add_argument("--list", action="store_true")
a = ap.parse_args()

KEY = os.environ.get("ELEVENLABS_API_KEY")
if not KEY:
    raise SystemExit("set ELEVENLABS_API_KEY in the environment first")


def api(url, data=None):
    req = urllib.request.Request(url, data=data, headers={
        "xi-api-key": KEY,
        "Content-Type": "application/json",
        "Accept": "application/json" if data is None else "audio/mpeg",
    })
    try:
        return urllib.request.urlopen(req, timeout=120).read()
    except urllib.error.HTTPError as e:
        raise SystemExit(f"ElevenLabs {e.code}: {e.read().decode('utf-8', 'replace')[:300]}")


if a.list:
    j = json.loads(api("https://api.elevenlabs.io/v1/voices"))
    for v in j.get("voices", []):
        print(f"{v['voice_id']}  {v['name']}  ({v.get('labels', {}).get('gender', '?')})")
    raise SystemExit(0)

lines = json.load(open(a.lines, encoding="utf-8"))
if a.limit:
    lines = lines[: a.limit]
chars = sum(len(l["text"]) for l in lines)
print(f"{len(lines)} clips, ~{chars} characters (ElevenLabs bills about 1 credit per character)", flush=True)
clips = os.path.join(a.work, "clips")
os.makedirs(clips, exist_ok=True)

url = f"https://api.elevenlabs.io/v1/text-to-speech/{a.voice}?output_format=pcm_24000"
for k, l in enumerate(lines):
    out = os.path.join(clips, f"{k:03d}.wav")
    if os.path.exists(out) and os.path.getsize(out) > 1000:
        continue
    body = json.dumps({"text": l["text"], "model_id": a.model,
                       "voice_settings": {"stability": 0.5, "similarity_boost": 0.75}}).encode("utf-8")
    pcm = api(url, body)  # raw 24 kHz 16-bit mono PCM
    raw = out + ".pcm"
    open(raw, "wb").write(pcm)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1",
                    "-i", raw, "-ar", "24000", "-ac", "1", "-sample_fmt", "s16", out], check=True)
    os.remove(raw)
    if (k + 1) % 20 == 0 or k + 1 == len(lines):
        print(f"clip {k + 1}/{len(lines)}", flush=True)
print("done", len(lines), "clips")
