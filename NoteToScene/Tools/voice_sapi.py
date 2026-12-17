"""Voices a NoteToScene narration with the built-in Windows voices (SAPI5), fully local, no key, no install.

Writes one clip per line into <workdir>/clips/NNN.wav (24 kHz mono), the cache voice_build.py reads, so
afterwards `python voice_build.py <lines.json> <workdir>` only lays out the timeline.

usage: python voice_sapi.py <lines.json> <workdir> [--voice "Microsoft David Desktop"] [--rate 0] [--limit N]
       python voice_sapi.py --list
  Default voice: Microsoft David Desktop (male). Female: Microsoft Zira Desktop.
  --rate   SAPI rate -10 (slow) .. 0 (normal) .. 10 (fast).  Run --list to see installed voices.
"""
import argparse, json, os, subprocess, sys, tempfile

ap = argparse.ArgumentParser()
ap.add_argument("lines", nargs="?")
ap.add_argument("work", nargs="?")
ap.add_argument("--voice", default="Microsoft David Desktop")
ap.add_argument("--rate", type=int, default=0)
ap.add_argument("--limit", type=int, default=0)
ap.add_argument("--list", action="store_true")
a = ap.parse_args()

PS = "powershell"  # resolved on PATH


def ps_run(script):
    r = subprocess.run([PS, "-NoProfile", "-NonInteractive", "-Command", script],
                       capture_output=True, text=True)
    if r.returncode != 0:
        sys.stderr.write(r.stderr)
        raise SystemExit(f"powershell failed: {r.returncode}")
    return r.stdout


if a.list:
    print(ps_run(
        "Add-Type -AssemblyName System.Speech;"
        "(New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices()"
        " | ForEach-Object { $_.VoiceInfo.Name }"))
    raise SystemExit(0)

lines = json.load(open(a.lines, encoding="utf-8"))
if a.limit:
    lines = lines[: a.limit]
clips = os.path.join(a.work, "clips")
os.makedirs(clips, exist_ok=True)

# One SAPI call per clip. Text is passed through a UTF-8 temp file so quotes and
# newlines in the narration never break the PowerShell command line.
for k, l in enumerate(lines):
    out = os.path.join(clips, f"{k:03d}.wav")
    if os.path.exists(out) and os.path.getsize(out) > 1000:
        continue
    raw = out + ".raw.wav"
    with tempfile.NamedTemporaryFile("w", suffix=".txt", encoding="utf-8", delete=False) as tf:
        tf.write(l["text"])
        txt = tf.name
    script = (
        "Add-Type -AssemblyName System.Speech;"
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;"
        f"$s.SelectVoice('{a.voice}');"
        f"$s.Rate = {a.rate};"
        f"$t = Get-Content -Raw -Encoding UTF8 '{txt}';"
        f"$s.SetOutputToWaveFile('{raw}');"
        "$s.Speak($t); $s.Dispose()"
    )
    ps_run(script)
    os.unlink(txt)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-ac", "1", "-ar", "24000",
                    "-sample_fmt", "s16", out], check=True)
    os.remove(raw)
    if (k + 1) % 20 == 0 or k + 1 == len(lines):
        print(f"clip {k + 1}/{len(lines)}", flush=True)
print("done", len(lines), "clips")
