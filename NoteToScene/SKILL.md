---
name: NoteToScene
version: 1.0.0
description: "Turns a course module or study-notes file (HTML, PDF, Markdown) into a full-coverage 3D voxel lesson: a scene plan with a coverage audit, a teacher narration with hooks and examples, a silent MP4 with captions, a voice-narrated MP4, a PDF of the slides, timed scripts, and a claude.ai artifact narrated in Claude's voice. USE WHEN make a video of this module, explain this module as a video, study video, lesson video from notes, narrate my study notes, turn my notes into a video, module explainer, PDF of the lesson slides. NOT FOR one-off motion graphics or launch films (HyperFrames), slide decks (Presentation)."
metadata:
  short-description: "Course module or study notes to a full-coverage 3D lesson: scene plan, teacher narration, silent and narrated MP4s, scripts, Claude-voiced artifact."
evals:
  deterministic:
    - command: "bun <skill-dir>/Tools/build.ts check --project $HOME/NoteToSceneProjects/<slug>"
      falsifier: "exits 1 when a scene and its narration fall out of step, a motif is unknown or a point is too long for the panel"
---

# NoteToScene

NoteToScene turns one course module, a file of study notes, into a lesson that covers every point in it. The model does the judgment work: it reads the whole file, plans scenes, audits coverage against the source, and writes a teacher narration. The tools do the rest without judgment. `Tools/engine.html` is a three.js voxel stage with one 3D motif per scene and a panel of points. `Tools/build.ts` turns `scenes.js` and `teach.js` into pages, scripts and captions. `Tools/record.ts` renders frames with Playwright's Chromium and ffmpeg, and prints the slides PDF with `--pdf`; `Tools/voice_build.py` voices the narration (`Tools/voice_kokoro.py` with the local Kokoro `am_michael` voice by default, or a Microsoft neural voice through edge-tts for Arabic), and `Tools/artifact.cjs` makes the claude.ai page narrated live in a Claude voice. A project lives in `~/NoteToSceneProjects/<slug>/`, and finished files are copied to `~/Downloads/`. Every timing is a pure function of the scene list, so the page, the MP4, the captions and the scripts always agree.

It runs in Claude Code and in Codex. In every command, `<skill-dir>` is this skill's own folder: `~/.claude/skills/NoteToScene` in Claude Code, `~/.codex/skills/NoteToScene` in Codex. Everything except the Artifact intent works in both; the artifact needs claude.ai, so in Codex it is not offered.

## Ideal State

- Every point, example, table row, list item, definition, exam trap and self-test question in the source appears in a scene. The coverage audit names each source section and where it landed, and lists nothing as dropped.
- The person gets the videos by default, each verified, with paths: the silent MP4 with built-in captions, the narrated MP4 with voice and captions, the slides PDF (one page per scene), and the timed and teacher scripts. The artifact link only comes when asked for. Unchecked parts are named as unchecked.
- The lesson teaches. Each scene opens with a hook, and each point gets a plain explanation with a concrete example, accurate to the source.

## Intent Routing

| Intent | Trigger | File |
|--------|---------|------|
| **Author** | "make a video of this module", "turn my notes into a video", first step of any run | `Intents/Author.md` |
| **Render** | "render the video", "silent video", "make the MP4", "give me the slides", "PDF of the video" | `Intents/Render.md` |
| **Narrate** | "add a voice", "narrated video", "teacher voice-over" | `Intents/Narrate.md` |
| **Artifact** (Claude only) | "narrated with Claude's voice", "make it an artifact", "open it in Claude" | `Intents/Artifact.md` |

| File | Read when |
|------|-----------|
| `Setup.md` | first run on a machine: Bun, ffmpeg, Playwright Chromium, the voice environment, CPU-only notes |

## Data & Config

Projects: `~/NoteToSceneProjects/<slug>/` holds `scenes.js`, `teach.js` and every generated file. Finished deliverables are copied to `~/Downloads/`. No personal data or keys are needed. The narrated MP4 sends narration text to Microsoft's speech service, and the person agrees to that before it runs. First-time setup: `Setup.md`.

## Gotchas

- Claude's own voice cannot be put into a file. The artifact speaks live through the page's `tts` capability, and the page never receives the audio. A voiced MP4 therefore uses edge-tts (found 2026-12-17).
- The HyperFrames render seam refuses Windows ("network sandbox is built for macOS only"). This skill's own recorder is the Windows path (found 2026-12-16).
- An MP4 cannot be opened until ffmpeg finishes writing it. A person who opens it mid-render sees "file is corrupt" (0xC00D36C4) (found 2026-12-16).
- Motif items must be placed at their home position before the group's bounding box is measured, or the fit-to-space scale stays 1 and wide motifs overflow into the panel (found 2026-12-16).
- `TIMING` must be read with `typeof TIMING !== "undefined"`, not `window.TIMING`: it is declared inside the page's closure (found 2026-12-17).
- `bun -e`, `python -c` and very long shell commands are refused here. Write a script file and run it (found 2026-12-16).
- Rendering speed: about 10 frames a second on one software (CPU) browser; about 46 a second with the GPU and 6 parallel workers (RTX 3060 Ti, 20 s clip at 30 fps: 60 s → 13 s, measured 2026-12-17). On full lessons it ran faster still: about 92–97 frames a second (CSA06, 2026-12-17: 43.5-minute silent in 14 min, 87-minute narrated in 27 min), so plan on render time ≈ a third of video length. Without a hardware GPU the recorder falls back to software and says so. Run renders in the background; `record.ts` prints rendered fps and an ETA every 300 frames.
- Arabic: `--lang ar` mirrors the layout (panel left, model right, tiles right to left) and uses Cairo; the HTML `<code>` spans stay left to right. Checked on a two-scene sample 2026-12-17.

## Examples

**Example 1: Full lesson from a notes file**
```
User: "Make a video that explains all of ~/Downloads/CSA_05_Study_Notes.html"
→ Author → Render → Narrate
→ 57 scenes, coverage audit with nothing dropped, 26-min silent MP4, 55-min narrated MP4, scripts (no artifact unless asked)
```

**Example 2: Only the Claude-voiced page**
```
User: "Make this module an artifact narrated with Claude's voice"
→ Author, then Artifact
→ An artifact link with a "Play the narrated lesson" button; the MP4s are offered, not made
```
