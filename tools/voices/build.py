"""Builds Justin's voice (assets/voices/), offline, once, on eSpeak NG (GPL-3.0: only the sound it makes ships,
never its code; credited in assets/sfx/CREDITS.md).

Justin says his lines in words, in his own voice (variants/duckjustin2; a word in ALL CAPS in variants/duckjustinshout,
shouted). (The merchants' babble and Yoruba voices went with Dead Ducks Arcade, Dec 2.)
Each file is trimmed, faded in and out (no pops), and saved small: 16 kHz mono MP3. It also writes js/voicelist.js:
each voice's lines, the file assets/voices/<voice>-<n>.mp3 being the line at n.

Usage: python3 tools/voices/build.py LINES.json   (LINES.json from: node tools/voices/lines.cjs <the game served>)
Needs espeak-ng 1.51 (apt install espeak-ng) and ffmpeg.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "assets", "voices")
RATE, KBPS = 16000, 24
# ---- rendering ----
def espeak(data, voice, text, wav, speed=175, amp=110):
    cmd = ["espeak-ng", "--path", data, "-v", "en-us+" + voice, "-s", str(speed), "-a", str(amp), "-w", wav]
    subprocess.run(cmd + [text], check=True)


def trim(src, dst, pad=0.09):
    f = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-af", f"{f},apad=pad_dur={pad}", dst], check=True)


def justin(data, tmp, line):
    """his words in runs: a word in ALL CAPS (and what's between two of them) in the shout voice, the rest in his own"""
    runs = []
    for t in re.findall(r"[A-Za-z']+|[^A-Za-z']+", line):
        word = bool(re.match(r"[A-Za-z']", t))
        kind = ("shout" if t.isupper() and len(t) > 1 else "say") if word else None
        if kind is None and runs:
            runs[-1][1] += t
        elif runs and runs[-1][0] == kind:
            runs[-1][1] += t
        else:
            runs.append([kind or "say", t])
    parts = []
    for i, (k, txt) in enumerate(runs):
        if not re.search(r"[A-Za-z]", txt):
            continue
        raw, cut = os.path.join(tmp, f"r{i}.wav"), os.path.join(tmp, f"c{i}.wav")
        if k == "shout":
            espeak(data, "duckjustinshout", txt, raw, speed=200, amp=190)
        else:
            espeak(data, "duckjustin2", txt, raw, speed=175, amp=110)
        trim(raw, cut)
        parts.append(cut)
    if not parts:  # ("...": a sigh)
        raw = os.path.join(tmp, "r.wav")
        espeak(data, "duckjustin2", "hmm", raw)
        trim(raw, os.path.join(tmp, "c.wav"))
        parts = [os.path.join(tmp, "c.wav")]
    return parts


def save(parts, tmp, mp3):
    """the parts end to end, held under a ceiling, faded in and out, as a small MP3"""
    lst = os.path.join(tmp, "list.txt")
    with open(lst, "w") as w:
        w.write("".join(f"file '{p}'\n" for p in parts))
    af = "alimiter=limit=0.5:level=0,afade=t=in:d=0.02,areverse,afade=t=in:d=0.02,areverse,apad=pad_dur=0.02"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-af", af, "-ar", str(RATE), "-ac", "1"]
        + ["-c:a", "libmp3lame", "-b:a", f"{KBPS}k", mp3],
        check=True,
    )


def main(lines_json):
    L = json.load(open(lines_json))
    voices = {"justin": L["justin"]}
    tmp = tempfile.mkdtemp()
    data = os.path.join(tmp, "espeak-ng-data")
    src = subprocess.run(["espeak-ng", "--version"], capture_output=True, text=True).stdout.split("Data at: ")[1].strip()
    shutil.copytree(src, data)
    for f in os.listdir(os.path.join(HERE, "variants")):
        shutil.copy(os.path.join(HERE, "variants", f), os.path.join(data, "voices", "!v", f))
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    for name, lines in voices.items():
        for n, line in enumerate(lines):
            d = os.path.join(tmp, f"{name}{n}")
            os.makedirs(d)
            save(justin(data, d, line), d, os.path.join(OUT, f"{name}-{n}.mp3"))
        print(f"{name:10} {len(lines)} lines")
    with open(os.path.join(ROOT, "js", "voicelist.js"), "w") as w:
        w.write(
            "/* ---------- the NPCs' voices (written by tools/voices/build.py: change them there, not here) ----------\n"
            "   Each voice's lines: assets/voices/<voice>-<n>.mp3 says the line at n. */\n"
            f"export const VOICES = {json.dumps(voices, ensure_ascii=False)};\n"
        )
    shutil.rmtree(tmp)
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print(f"{len(os.listdir(OUT))} files, {total / 1024:.0f} KB")


if __name__ == "__main__":
    main(*sys.argv[1:])
