"""Local screenshot collector for a hands-on lab.

Install dependencies: python -m pip install pillow pynput
Run: python lab_evidence_capture.py
Open the lab in the foreground. After each completed step, press
Ctrl+Alt+F8 to capture the primary display. Press Ctrl+Alt+F9 to finish.

This program does not connect to a target, execute lab commands, automate
sign-ins, or change any system or database settings.
"""
from __future__ import annotations

import argparse
import csv
import html
import threading
import time
from datetime import datetime
from pathlib import Path


def now() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def write_index(folder: Path, rows: list[dict[str, str]]) -> None:
    items = "\n".join(
        '<section><h2>Step {}</h2><p>{}</p>'
        '<a href="{}"><img src="{}" alt="Screenshot for step {}"></a></section>'.format(
            html.escape(row["step"]),
            html.escape(row["captured_at"]),
            html.escape(row["filename"], quote=True),
            html.escape(row["filename"], quote=True),
            html.escape(row["step"]),
        )
        for row in rows
    )
    (folder / "index.html").write_text(
        """<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lab evidence</title>
<style>
body{font:16px system-ui,sans-serif;background:#f5f7fb;color:#17223b;
max-width:980px;margin:40px auto;padding:0 18px}
section{background:white;border:1px solid #dbe1e9;padding:20px;margin:20px 0;border-radius:12px}
img{display:block;width:100%;height:auto;border:1px solid #dee4ec}
h1,h2{margin:0 0 10px}p{color:#536078}
</style><h1>Lab evidence screenshots</h1>""" + items + "</html>",
        encoding="utf-8",
    )


def collect(output: Path, start_step: int, all_screens: bool) -> None:
    try:
        from PIL import ImageGrab
        from pynput import keyboard
    except ImportError:
        raise SystemExit("Install dependencies: python -m pip install pillow pynput")

    output.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    folder = output / ("evidence_" + stamp)
    folder.mkdir()
    rows: list[dict[str, str]] = []
    lock = threading.Lock()
    step_number = start_step

    def capture() -> None:
        nonlocal step_number
        if not lock.acquire(blocking=False):
            return
        try:
            # Give the hotkey a moment to be released before grabbing the screen.
            time.sleep(0.3)
            number = f"{step_number:03d}"
            name = f"step_{number}.png"
            path = folder / name
            image = ImageGrab.grab(all_screens=all_screens)
            image.save(path)
            rows.append({"step": str(step_number), "captured_at": now(), "filename": name})
            with (folder / "manifest.csv").open("w", encoding="utf-8", newline="") as f:
                writer = csv.DictWriter(f, fieldnames=["step", "captured_at", "filename"])
                writer.writeheader()
                writer.writerows(rows)
            write_index(folder, rows)
            step_number += 1
            print(f"Saved {path.name}", flush=True)
        except Exception as exc:
            print(f"Screenshot failed: {exc}", flush=True)
        finally:
            lock.release()

    print(f"Evidence folder: {folder.resolve()}")
    print("Ctrl+Alt+F8: capture the next completed step")
    print("Ctrl+Alt+F9: finish")
    print("Keep the lab window in the foreground. Avoid capturing passwords or account secrets.")
    write_index(folder, rows)

    def stop() -> None:
        listener.stop()

    with keyboard.GlobalHotKeys({
        "<ctrl>+<alt>+<f8>": capture,
        "<ctrl>+<alt>+<f9>": stop,
    }) as listener:
        try:
            listener.join()
        except KeyboardInterrupt:
            listener.stop()

    print(f"Finished: {len(rows)} screenshot(s).")
    print(f"Open {folder / 'index.html'} to review them.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path.home() / "LabEvidence")
    parser.add_argument("--start-step", type=int, default=1)
    parser.add_argument("--all-screens", action="store_true", help="Capture every monitor (Windows).")
    args = parser.parse_args()
    if args.start_step < 1:
        parser.error("--start-step must be at least 1")
    collect(args.output, args.start_step, args.all_screens)


if __name__ == "__main__":
    main()
