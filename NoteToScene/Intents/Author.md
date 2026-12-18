# Author

A complete, checked lesson plan for one module: `scenes.js` (what is on screen) and `teach.js` (what the teacher says), in `~/NoteToSceneProjects/<slug>/`, with a coverage audit against the source.

## Ideal State

- Two questions only, before anything else, asked together in one `AskUserQuestion` call so the person answers both at once; both answers are remembered for the rest of the session and not asked again. No other questions are asked before starting.
  1. **Hardware:** "Does this computer have a graphics card (NVIDIA or AMD), or built-in graphics such as Intel Core Ultra or Iris?" The answer drives the hardware check in `Intents/Render.md` § Hardware check.
  2. **Voice:** "Which voice should read the narration?" with these four options (the voice table in `Intents/Narrate.md` maps each to its backend):
     - **Local AI — Kokoro Michael (default, recommended):** `am_michael`, runs on this PC, free and unlimited, nothing leaves the machine. The default when the person does not pick.
     - **Windows built-in (SAPI):** `voice_sapi.py`, the Microsoft David / Zira voices, fully local, no key, plainest sound.
     - **API — ElevenLabs:** `voice_eleven.py`, most natural, but paid and the narration text is sent to ElevenLabs' servers; needs `ELEVENLABS_API_KEY` and the person's agreement. The free tier covers only ~10 min of audio a month (one lesson runs over that), so state a dollar/length estimate from the character count before a full run.
     - **Claude's voice (artifact only):** no MP4; the lesson becomes a claude.ai artifact that speaks live in Claude's voice through the page. Runs the **Artifact** intent instead of **Narrate**. Say plainly that this voice plays only inside Claude's own page in a browser — it cannot be put into an MP4 and does not play in ChatGPT or other players.
  The other defaults are not asked: **English**, the **videos** (silent MP4 and narrated MP4, with their scripts, captions and slides PDF) and **30 fps**, unless the request itself names something else. When the request already names a voice or asks for the Claude-voiced artifact, skip the voice question and use it. The chosen voice and the other defaults are stated in one line at the start. For Arabic, edge-tts voices the narration (`ar-SA-HamedNeural` by default) whichever voice family was picked, since Kokoro and SAPI have no Arabic.
- Only when the request asks for Arabic, every scene title, point, tile label and teaching line is written in clear Modern Standard Arabic. Technical terms, commands, event IDs and acronyms stay in their original Latin form inside `<code>` or as-is (e.g. `Get-WinEvent`, `4625`, `SIEM`), and the project is built with `--lang ar`, which gives a right-to-left layout and the Cairo font.
- The whole source was read: every page of a PDF, and every section of an HTML or Markdown file, including tables, callouts, examples, exam traps, revision sheets and self-test questions.
- `scenes.js` defines `var SC=[...]`, one object per scene: `k` (section kicker in capitals), `t` (title), `m` (motif), the motif's items, and `b`, 2 to 6 points as `["text with <b>bold</b> terms", hi]`. `hi` is the motif item that lights up, or -1.
- The motif fits the idea. `cycle` is a loop or process cycle (labels `L`), `stairs` is an ordered sequence or levels, `stack` is layers such as OSI or rule parts, `diamond` is exactly four related components, `chain` is a linear flow (`c` = columns), `tiles` is a set of peers (`c` = columns), `bars` is counts or a spike (`V` values, `L` labels, optional `H` = indexes to draw red), and `compare` is a baseline vs current, or two lists (`A`, `B`; `hA`, `hB` are the column headers and default to BASELINE / CURRENT, so set them for any pair that is not a before/after; `same:true` for no "new" highlight).
- Every source section maps to one or more scenes in source order, followed by the revision scenes (every "if the question says… think of" pair), the sequences to memorize, quick-reference tables, every self-test question with its answer, and a takeaway.
- `teach.js` defines `var TEACH=[[hook, [line per point]], ...]` with exactly one entry per scene and one line per point. Each hook is a scenario, question or analogy. Each line explains its point plainly with a concrete example, in the language of the notes.
- `bun Tools/build.ts check --project <dir>` exits 0.
- A coverage audit table (source section → scene numbers) is shown to the person before rendering, and nothing in it reads "dropped".

## Anti-criteria

- Never summarizes away a point to save time. Length follows the source; a 70-page module may need 50 or more scenes.
- Never invents facts, products or numbers beyond the source. An example illustrates a source point and does not add a new claim. A source inconsistency is reported in the scene that covers it, the way the notes report it.
- Never puts more than 6 points in a scene, or a point over about 190 characters. A long section is split into scenes.
- Never builds on a guessed file: if the path is missing or unreadable, ask once.
- Asks only the two opening questions (hardware and voice); never asks about language, outputs or frame rate — use the defaults above unless the request names one.

## Tool contract

```bash
mkdir -p ~/NoteToSceneProjects/<slug>
# write scenes.js and teach.js there with the Write tool
bun <skill-dir>/Tools/build.ts check --project ~/NoteToSceneProjects/<slug>
bun <skill-dir>/Tools/build.ts all --project ~/NoteToSceneProjects/<slug> --title "<Module title>" --lang en|ar
```
`--title` and `--lang` are saved in `project.json`; later commands reuse them.
`check` prints scene and point counts, the silent length and the narration length, or each problem; exit 1 on any problem. `all` writes `page.html`, `script.md`, `captions.srt`, `teacher_script.md`, `lines.json` and `artifact.html` (the artifact file is only uploaded when the person asks for the artifact).

Reading the source: HTML and Markdown with Read (strip tags with a small node script for a long HTML file); PDF with Read using `pages` in ranges of 20.

## Output format

The coverage audit table, then: scenes, points, silent length and narration length from `check`, and the next step offered (render, narrate, artifact).

## References

- `Tools/engine.html`: motif builders `M_tiles`, `M_cycle`, `M_stairs`, `M_stack`, `M_diamond`, `M_chain`, `M_bars` and `M_compare` show each motif's fields.
- `Setup.md`: install steps; the first authored project becomes the worked example for later ones.
