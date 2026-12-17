// Records a NoteToScene page frame by frame (seek(t) per frame) into an MP4 with ffmpeg, using the Playwright Chromium.
// Frames can render on the GPU and in parallel: the timeline is split into contiguous ranges, each worker
// (its own browser) encodes its range to a part file, and the parts are joined without re-encoding.
//
// usage: bun record.ts --page <page.html> --out <file.mp4> [--fps 30] [--workers N] [--gpu on|off] [--start s] [--end s]
//        bun record.ts --page <page.html> --stills 12,75 --stills-dir <dir> [--gpu on|off]
//        bun record.ts --page <page.html> --probe        prints the WebGL renderer each GPU mode gets, then exits
//   --workers  parallel browsers (default: half the CPU cores, at most 6)
//   --gpu      on = ANGLE Direct3D 11 (hardware), off = SwiftShader (software). Default on; falls back to off
//              when the hardware renderer is not available, and says so.
//   --start/--end  render only that part of the timeline, in seconds (for benchmarks and quick previews)
import { chromium, type Browser, type Page } from "playwright-core";
import { spawn } from "node:child_process";
import { join, dirname, basename } from "node:path";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";

const args = process.argv.slice(2);
const opt = (n: string, d?: string) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
const has = (n: string) => args.includes("--" + n);
const fps = Number(opt("fps", "30"));
const out = opt("out", "video.mp4")!;
const stills = opt("stills");
const pwRoot = join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const chromiumDir = existsSync(pwRoot) ? readdirSync(pwRoot).filter(d => /^chromium-\d+$/.test(d)).sort().pop() : undefined;
const exe = process.env.NOTETOSCENE_CHROME ?? (chromiumDir ? join(pwRoot, chromiumDir, "chrome-win64", "chrome.exe") : "");
if (!existsSync(exe)) { console.error("chromium not found: " + exe); process.exit(2); }
const pagePath = opt("page")!;
if (!pagePath) { console.error("--page is required"); process.exit(1); }
const pageUrl = "file:///" + pagePath.replace(/\\/g, "/") + "?record";

const GPU_ARGS = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--force-device-scale-factor=1"];
const SW_ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--force-device-scale-factor=1"];

async function open(gpu: boolean): Promise<{ browser: Browser; page: Page; renderer: string }> {
  const browser = await chromium.launch({ executablePath: exe, headless: true, args: gpu ? GPU_ARGS : SW_ARGS });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on("pageerror", e => console.error("pageerror:", e.message));
  await page.goto(pageUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => (window as any).ready);
  await page.waitForTimeout(300);
  const renderer: string = await page.evaluate(() => {
    const cv = document.getElementById("gl") as HTMLCanvasElement; const gl = (cv.getContext("webgl2") || cv.getContext("webgl")) as WebGLRenderingContext | null;
    const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
    return gl ? String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : "no webgl";
  });
  return { browser, page, renderer };
}
const isSoftware = (r: string) => /swiftshader|software|llvmpipe|basic render/i.test(r);

if (has("probe")) {
  for (const gpu of [true, false]) { const o = await open(gpu); console.log(`gpu ${gpu ? "on " : "off"}: ${o.renderer}`); await o.browser.close(); }
  process.exit(0);
}

// choose the renderer once: GPU unless asked otherwise or unavailable
let gpu = opt("gpu", "on") !== "off";
let first = await open(gpu);
if (gpu && isSoftware(first.renderer)) {
  console.log(`gpu requested but renderer is "${first.renderer}"; using software rendering`);
  await first.browser.close(); gpu = false; first = await open(false);
}
console.log("renderer", first.renderer);
const dur: number = await first.page.evaluate(() => (window as any).DURATION);
console.log("duration", dur.toFixed(1));

if (stills) {
  const dir = opt("stills-dir", "stills")!; mkdirSync(dir, { recursive: true });
  for (const s of stills.split(",").map(Number)) {
    await first.page.evaluate(t => (window as any).seek(t), s);
    writeFileSync(join(dir, `at-${s}.png`), await first.page.locator("#frame").screenshot({ type: "png" }));
    console.log("still", s);
  }
  await first.browser.close();
  process.exit(0);
}

const startS = Math.max(0, Number(opt("start", "0")));
const endS = Math.min(dur, Number(opt("end", String(dur))));
const f0 = Math.round(startS * fps), f1 = Math.round(endS * fps);
const total = f1 - f0 + 1;
const workers = Math.max(1, Math.min(total, Number(opt("workers", String(Math.min(6, Math.max(1, Math.floor(cpus().length / 2))))))));
console.log(`frames ${total} (${(total / fps).toFixed(1)} s at ${fps} fps), workers ${workers}, gpu ${gpu ? "on" : "off"}`);

const partsDir = join(dirname(out), "." + basename(out) + ".parts");
mkdirSync(partsDir, { recursive: true });
let done = 0; const t0 = Date.now();
const report = () => { const el = (Date.now() - t0) / 1000, rate = done / el; console.log(`frame ${done}/${total}  ${rate.toFixed(1)} fps rendered  eta ${Math.round((total - done) / Math.max(rate, 0.01))} s`); };

async function worker(w: number, a: number, b: number) {
  const o = w === 0 ? first : await open(gpu);
  const part = join(partsDir, `part-${String(w).padStart(2, "0")}.mp4`);
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-preset", "medium", "-r", String(fps), part], { stdio: ["pipe", "ignore", "inherit"] });
  const shot = o.page.locator("#frame");
  for (let i = a; i <= b; i++) {
    await o.page.evaluate(t => (window as any).seek(t), i / fps);
    const buf = await shot.screenshot({ type: "jpeg", quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r));
    done++; if (done % 300 === 0) report();
  }
  ff.stdin.end();
  const code: number = await new Promise(r => ff.on("close", r));
  await o.browser.close();
  if (code !== 0) throw new Error(`ffmpeg failed on part ${w}`);
  return part;
}

const per = Math.ceil(total / workers);
const ranges = Array.from({ length: workers }, (_, w) => [f0 + w * per, Math.min(f1, f0 + (w + 1) * per - 1)] as const).filter(([a, b]) => a <= b);
const parts = await Promise.all(ranges.map(([a, b], w) => worker(w, a, b)));
report();

// join the parts without re-encoding
const list = join(partsDir, "list.txt");
writeFileSync(list, parts.map(p => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
const join_ = spawn("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", "-map_metadata", "-1", out], { stdio: ["ignore", "ignore", "inherit"] });
const jc: number = await new Promise(r => join_.on("close", r));
if (jc !== 0) { console.error("joining parts failed; parts kept in " + partsDir); process.exit(1); }
rmSync(partsDir, { recursive: true, force: true });
console.log(`wrote ${out} in ${Math.round((Date.now() - t0) / 1000)} s`);
