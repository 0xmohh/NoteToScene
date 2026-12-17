#!/usr/bin/env bun
// NoteToScene build tool. A project folder holds scenes.js (var SC=[...]) and teach.js (var TEACH=[...]);
// this tool checks them and writes every derived file. Rendering and voice are separate tools (record.ts, voice_build.py).
//
// usage: bun build.ts <command> --project <dir> [--title "..."]
//   check      scene/teach alignment, motif sizes, script parse; exit 1 on any problem
//   page       <dir>/page.html        silent page, word-timed (also the recording source)
//   scripts    <dir>/script.md, <dir>/captions.srt (silent timing), <dir>/teacher_script.md, <dir>/lines.json (for voice)
//   narrated   <dir>/narrated.html    page timed to <dir>/voice/timing.json (run voice_build.py first)
//   artifact   <dir>/artifact.html    claude.ai page narrated live in a Claude voice
//   all        check + page + scripts + artifact
// options: --title "..."  --lang en|ar (Arabic: right-to-left layout, Cairo font, Arabic voice in the artifact); both are remembered in project.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (n: string, d?: string) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
const dir = opt("project");
if (!cmd || !dir) { console.error("usage: bun build.ts <check|page|scripts|narrated|artifact|all> --project <dir> [--title T]"); process.exit(1); }
const ENGINE = join(import.meta.dir, "engine.html");
const load = (f: string, name: string) => new Function(readFileSync(join(dir, f), "utf8") + `;return ${name}`)();
const SC: any[] = load("scenes.js", "SC");
const TEACH: any[] = existsSync(join(dir, "teach.js")) ? load("teach.js", "TEACH") : [];
// language: --lang en|ar, remembered in project.json so later commands use the same one
const projFile = join(dir, "project.json");
const proj = existsSync(projFile) ? JSON.parse(readFileSync(projFile, "utf8")) : {};
if (opt("lang")) proj.lang = opt("lang");
if (opt("title")) proj.title = opt("title");
const LANG = proj.lang === "ar" ? "ar" : "en";
const title = proj.title ?? SC[0]?.t ?? "Study lesson";
const MOTIFS = new Set(["tiles", "cycle", "stairs", "stack", "diamond", "chain", "bars", "compare"]);

// same timing rule the engine uses when no TIMING is given
const words = (s: string) => s.replace(/<[^>]+>/g, "").split(/\s+/).length;
let T = 0;
for (const s of SC) { s.a = T; let t = 1.6; s.bt = s.b.map((p: any) => { const at = t; t += Math.min(7.5, Math.max(3.6, 1.3 + words(p[0]) * 0.27)); return at; }); s.len = t + 1.4; T += s.len; s.e = T; }
const mmss = (x: number) => Math.floor(x / 60) + ":" + String(Math.floor(x % 60)).padStart(2, "0");
const plainSay = (h: string) => h.replace(/<[^>]+>/g, "").replace(/\s*→\s*/g, " — then ").replace(/\s·\s/g, ". ").replace(/≠/g, "is not").replace(/&amp;/g, "and").replace(/\s+/g, " ").trim();

function check(): string[] {
  const bad: string[] = [];
  SC.forEach((s, i) => {
    if (!MOTIFS.has(s.m)) bad.push(`scene ${i}: unknown motif ${s.m}`);
    if (!s.k || !s.t || !Array.isArray(s.b) || !s.b.length) bad.push(`scene ${i}: needs k, t and at least one point`);
    if (s.b?.length > 6) bad.push(`scene ${i}: ${s.b.length} points; the panel holds 6, split the scene`);
    const items = s.m === "bars" ? s.V?.length : s.m === "compare" ? (s.A?.length ?? 0) + (s.B?.length ?? 0) : s.L?.length;
    if (!items) bad.push(`scene ${i}: motif ${s.m} has no items`);
    if (s.m === "diamond" && s.L?.length !== 4) bad.push(`scene ${i}: diamond needs exactly 4 labels`);
    if (s.m === "bars" && s.V?.length !== s.L?.length) bad.push(`scene ${i}: bars need V and L of equal length`);
    s.b?.forEach((p: any, j: number) => {
      if (!Array.isArray(p) || typeof p[0] !== "string" || typeof p[1] !== "number") bad.push(`scene ${i} point ${j}: must be ["text", hi]`);
      else if (p[1] >= items) bad.push(`scene ${i} point ${j}: hi ${p[1]} beyond ${items} items`);
      else if (p[0].replace(/<[^>]+>/g, "").length > 190) bad.push(`scene ${i} point ${j}: ${p[0].length} chars, too long for the panel`);
    });
    if (TEACH.length) {
      if (!TEACH[i]) bad.push(`teach: scene ${i} missing`);
      else if (TEACH[i][1].length !== s.b.length) bad.push(`teach: scene ${i} has ${TEACH[i][1].length} lines for ${s.b.length} points`);
      else if ([TEACH[i][0], ...TEACH[i][1]].some((l: string) => !l || l.length > 1900)) bad.push(`teach: scene ${i} has an empty or over-long line`);
    }
  });
  if (TEACH.length && TEACH.length !== SC.length) bad.push(`teach: ${TEACH.length} scenes for ${SC.length}`);
  return bad;
}

function page(timing?: string): string {
  const sc = readFileSync(join(dir, "scenes.js"), "utf8").replace(/^\/\/.*\n/gm, "");
  let s = readFileSync(ENGINE, "utf8").replace("/*@@SCENES@@*/", sc).replace("/*@@TIMING@@*/", timing ? `var TIMING=${timing};` : "").replace("@@TITLE@@", title.replace(/[<&]/g, "")).replace("/*@@LANG@@*/", `var LANG="${LANG}";`);
  for (const m of s.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(m[1]);
  return s;
}

function run(c: string) {
  if (c === "check") {
    const bad = check();
    const tw = TEACH.reduce((n: number, t: any) => n + [t[0], ...t[1]].join(" ").split(/\s+/).length, 0);
    console.log(bad.length ? bad.join("\n") : `ok: ${SC.length} scenes, ${SC.reduce((n, s) => n + s.b.length, 0)} points, silent ${mmss(T)}` + (TEACH.length ? `, narration ~${Math.round(tw / 150)} min (${tw} words)` : ", no teach.js yet"));
    if (bad.length) process.exit(1);
  } else if (c === "page") {
    writeFileSync(join(dir, "page.html"), page()); console.log("page.html", mmss(T));
  } else if (c === "narrated") {
    const tj = join(dir, "voice", "timing.json");
    if (!existsSync(tj)) { console.error("run voice_build.py first: " + tj + " missing"); process.exit(2); }
    writeFileSync(join(dir, "narrated.html"), page(readFileSync(tj, "utf8"))); console.log("narrated.html");
  } else if (c === "scripts") {
    let md = `# ${title}\n## Voice-over script (silent video timing)\n\nTotal ${mmss(T)}, ${SC.length} scenes.\n\n---\n`;
    const cues: [number, number, string][] = [];
    SC.forEach((s, i) => {
      md += `\n### [${mmss(s.a)}] Scene ${i + 1} — ${s.t}\n*${s.k.replace(/·/g, "—")}*\n\n**[${mmss(s.a + 0.4)}]** ${s.t}.\n\n`;
      cues.push([s.a + 0.3, s.a + s.bt[0] - 0.05, s.t]);
      s.b.forEach((p: any, j: number) => {
        md += `**[${mmss(s.a + s.bt[j])}]** ${plainSay(p[0])}\n\n`;
        cues.push([s.a + s.bt[j], j + 1 < s.b.length ? s.a + s.bt[j + 1] - 0.05 : s.e - 0.6, p[0].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&")]);
      });
    });
    writeFileSync(join(dir, "script.md"), md);
    const ts = (x: number) => { const ms = Math.round(x * 1000); return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60].map(v => String(v).padStart(2, "0")).join(":") + "," + String(ms % 1000).padStart(3, "0"); };
    const wrap = (t: string) => { if (t.length <= 62) return t; const m = t.lastIndexOf(" ", Math.ceil(t.length / 2) + 8); return m > 0 ? t.slice(0, m) + "\n" + t.slice(m + 1) : t; };
    writeFileSync(join(dir, "captions.srt"), cues.map((c, k) => `${k + 1}\n${ts(c[0])} --> ${ts(c[1])}\n${wrap(c[2])}\n`).join("\n"));
    if (TEACH.length) {
      let tm = `# ${title}\n## Teacher narration script\n\nEach scene opens with a hook, then one teaching line per point on screen.\n\n---\n`;
      const lines: any[] = [];
      SC.forEach((s, i) => {
        tm += `\n### Scene ${i + 1} — ${s.t}\n*${s.k.replace(/·/g, "—")}*\n\n> **Hook:** ${TEACH[i][0]}\n\n` + TEACH[i][1].map((l: string, j: number) => `${j + 1}. ${l}`).join("\n") + "\n";
        lines.push({ scene: i, kind: "hook", j: -1, text: TEACH[i][0] });
        TEACH[i][1].forEach((t: string, j: number) => lines.push({ scene: i, kind: "point", j, text: t }));
      });
      writeFileSync(join(dir, "teacher_script.md"), tm);
      writeFileSync(join(dir, "lines.json"), JSON.stringify(lines));
    }
    console.log("scripts written" + (TEACH.length ? " (with teacher script and lines.json)" : " (no teach.js: teacher script skipped)"));
  } else if (c === "artifact") {
    if (!TEACH.length) { console.error("artifact needs teach.js"); process.exit(2); }
    if (!existsSync(join(dir, "page.html"))) run("page");
    const tw = TEACH.reduce((n: number, t: any) => n + [t[0], ...t[1]].join(" ").split(/\s+/).length, 0);
    const r = Bun.spawnSync(["node", join(import.meta.dir, "artifact.cjs"), join(dir, "page.html"), join(dir, "teach.js"), join(dir, "artifact.html"), title, String(Math.round(tw / 150)), String(Math.round(T / 60)), String(SC.length), LANG], { stdout: "pipe", stderr: "pipe" });
    if (r.exitCode !== 0) { console.error(r.stderr.toString()); process.exit(1); }
    console.log(r.stdout.toString().trim());
  } else if (c === "all") {
    run("check"); run("page"); run("scripts"); if (TEACH.length) run("artifact");
  } else { console.error("unknown command " + c); process.exit(1); }
}
mkdirSync(dir, { recursive: true });
if (opt("lang") || opt("title")) writeFileSync(projFile, JSON.stringify(proj, null, 2));
run(cmd);
