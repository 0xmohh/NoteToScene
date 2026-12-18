# Render

The silent lesson video: `~/Downloads/<Name>_explained.mp4` at 1280×720, with the on-screen points built in as a caption track, plus its `.srt` and timed `script.md` beside it, and the slides as `~/Downloads/<Name>_slides.pdf`: the same scenes as the video, one page each.

## Ideal State

- Stills of the densest scenes (most tiles, most points, `compare` and `stairs` with 6 items) were viewed before the full render, and no motif overlaps the text panel or leaves the frame.
- The MP4's duration matches the `duration` that `record.ts` printed, to within one second, and it has a video track and a `mov_text` subtitle track.
- A frame from the middle of the finished file was extracted and viewed.
- The slides PDF is made on every run, without being asked. Its page count equals the scene count from `build.ts check`, every point shows on its page, and pages from the start, middle and end were viewed.
- The video is opened for the person once it is verified, and they get progress as frames done out of the total, with a clock-time estimate, whenever they ask.

- Before the first render, the hardware is settled (§ Hardware check): a "yes" answer was checked by detection and the `--probe` renderer line, a "no" (or a detection that finds no usable GPU) was told plainly that rendering and voicing run on the CPU, and either way the person got a time estimate for the silent video, the voice and the narrated video before anything long started.

## Anti-criteria

- Never starts a render longer than 10 minutes without first giving the person its estimated time.
- Never opens the MP4 before ffmpeg finished: a partial file shows as corrupt.
- Never reports an ETA from file size; use the `frame N/TOTAL … eta` lines that record.ts prints.
- Never restarts a render without stopping the previous one by its task id.

## Tool contract

```bash
cd <skill-dir>/Tools
bun record.ts --page ~/NoteToSceneProjects/<slug>/page.html --stills 30,400,900 --stills-dir ~/NoteToSceneProjects/<slug>/stills
bun record.ts --page ~/NoteToSceneProjects/<slug>/page.html --fps 30 --out ~/NoteToSceneProjects/<slug>/silent.mp4      # run in background; 30 is the default
bun record.ts --page ~/NoteToSceneProjects/<slug>/page.html --pdf ~/Downloads/<Name>_slides.pdf      # slides PDF, seconds not minutes
ffmpeg -v error -y -i silent.mp4 -i captions.srt -map 0:v -map 1 -c:v copy -c:s mov_text -metadata:s:s:0 language=eng -disposition:s:0 default -movflags +faststart ~/Downloads/<Name>_explained.mp4
```
`record.ts` prints `duration <seconds>` first, then `frame N/TOTAL` every 150 frames. 30 fps is the default. By default the recorder uses the GPU (ANGLE Direct3D 11) and half the CPU cores as parallel workers (at most 6), each rendering one stretch of the timeline into a part file that is joined without re-encoding. That is about 46 frames a second on an RTX 3060 Ti, so a 26-minute lesson takes about 17 minutes. It prints `renderer …` (check it names the GPU), then rendered fps and an ETA every 300 frames. `--probe` shows which renderer each mode gets. It finds Chromium under `%LOCALAPPDATA%/ms-playwright/chromium-*`; override it with `NOTETOSCENE_CHROME`.

**Slides PDF.** `--pdf` writes one 16:9 page per scene with all its points shown and no single tile lit; the text is real (selectable, searchable) and the 3D scene is a 2560×1440 image. It needs no finished video, so it can be handed over before the long render. CSA06: 103 pages, 12 MB, 9 s on the GPU (2026-12-19). It prints `text taller than the panel on slides: …` when a page overflows; split those scenes. A `page.html` built before this existed exits 2: run `bun build.ts page --project <dir>` first.

### Hardware check

Ask once (see `Intents/Author.md`): does the computer have a graphics card or built-in graphics?

- **Yes:** detect it, then confirm the browser can use it:
  ```bash
  powershell -NoProfile -Command "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion"
  nvidia-smi --query-gpu=name,memory.total --format=csv   # NVIDIA only; "not found" means no NVIDIA card
  bun record.ts --page ~/NoteToSceneProjects/<slug>/page.html --probe
  ```
  The `gpu on:` line must name the GPU (NVIDIA, AMD Radeon, Intel Arc/Iris/UHD). If it names SwiftShader, or detection lists only "Microsoft Basic Display Adapter", treat it as **No**.
  - NVIDIA: render with the defaults; Kokoro uses CUDA when the cu124 torch is installed (`voice_kokoro.py` prints `device cuda`).
  - Built-in (Intel, AMD APU): render with `--workers 2`; Kokoro runs on the CPU (`device cpu`). Ask the person to plug the laptop in.
- **No:** tell the person, in one line, that the video and the voice will run on the CPU, and give the estimate below. Render with `--gpu off`, and offer `--fps 15` to halve the time.

**Estimate, measured not guessed.** Render a 60-second stretch with the flags the real render will use and read the last `fps rendered` it prints (under a minute on a GPU, about 3 minutes on the CPU). A 10-second stretch is useless: browser start-up dominates it (9.5 fps measured where full renders run at 90). The 60-second figure still reads about a third low (64 fps against 92 on full CSA06 renders), so the estimate errs long, which is the safe side:
```bash
bun record.ts --page ~/NoteToSceneProjects/<slug>/page.html --start 60 --end 120 --out ~/NoteToSceneProjects/<slug>/stills/speedtest.mp4   # add --gpu off / --workers 2 to match
```
render minutes ≈ (video seconds × fps) ÷ measured fps ÷ 60, for the silent video and again for the narrated one (narrated length ≈ 2 × silent). For the voice, time the 3-clip Kokoro sample and scale by the number of lines in `lines.json`. Reference points: about 90 fps with an RTX 3060 Ti and 6 workers; about 10 fps on the CPU alone; built-in GPUs fall between and were not measured. State the estimates as clock times, e.g. "silent video ~2 h, voice ~45 min, narrated video ~4 h".

### Intent-to-Flag Mapping

| User says | Flag | Effect |
|-----------|------|--------|
| nothing said | `--fps 30` | default, smooth |
| "faster render" | `--fps 15` | half the render time |
| "no GPU" / GPU errors | `--gpu off` | software rendering, about 4.6× slower |
| "use fewer cores" | `--workers 2` | less load on the PC, slower |
| "preview a part" | `--start 400 --end 420` | renders only that stretch |
| "just the slides", "PDF" | `--pdf <file.pdf>` | slides PDF only, no video |
| "show me a frame first" | `--stills t1,t2` | PNGs only, no video |

## Output format

The path, duration, size and tracks; the frame that was checked; anything not checked.
