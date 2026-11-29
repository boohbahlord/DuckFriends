"""Builds the NPCs' voices (assets/voices/), offline, once, on eSpeak NG (GPL-3.0: only the sound it makes ships,
never its code; credited in assets/sfx/CREDITS.md).

Justin says his lines in words, in his own voice (variants/duckjustin2; a word in ALL CAPS in variants/duckjustinshout,
shouted). Every other NPC babbles: no real words, each word's vowels turned into soft syllables that keep the line's
shape (as Animal Crossing's), a word in ALL CAPS shouted. Babatunde's and Omowunmi's Yoruba lines babble on Yoruba's
own tones: each syllable's pitch follows its mark (acute high, grave low, none mid; I want it respected, Nov 28).
Each file is trimmed, faded in and out (no pops), and saved small: 16 kHz mono MP3. It also writes js/voicelist.js:
each voice's lines, the file assets/voices/<voice>-<n>.mp3 being the line at n.

Usage: python3 tools/voices/build.py LINES.json   (LINES.json from: node tools/voices/lines.cjs <the game served>)
Needs espeak-ng 1.51 (apt install espeak-ng) and ffmpeg.
"""

import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(ROOT, "assets", "voices")
RATE, KBPS = 16000, 24
# the babbling voices: eSpeak's own variants (croak, klatt, Annie) and ours (duckf: a grown woman, never tiny or girly)
BABBLE = {"croak": "croak", "klatt": "klatt", "duckf": "duckf", "annie": "Annie"}
YORUBA = {"babatunde": "croak", "omowunmi": "duckf"}  # (each one's own lines, in their voice)

# ---- babble: each vowel group with the consonant before it, softened, so a line keeps its shape ----
V = {"a": "ma", "e": "meh", "i": "mi", "o": "mo", "u": "muh", "y": "mi", "ou": "mow", "oi": "moy", "ee": "mee"}
V.update({"oo": "moo", "ai": "may", "ey": "may", "ay": "may"})
SOFT = {"t": "d", "k": "g", "c": "g", "q": "g", "p": "b", "s": "h", "z": "h", "f": "h", "x": "h", "j": "y"}
SOFT.update({"r": "w", "v": "b"})


def soft(c):
    k = SOFT.get(c, c or "h")
    return k if k in "bdghlmnwy" else "h"


def babble_word(w):
    out = [soft(c[-1:]) + V.get(g, V.get(g[0], "muh"))[1:] for c, g in re.findall(r"([^aeiouy]*)([aeiouy]+)", w.lower())]
    return "".join(out) or "m"


def babble(line):
    """a line as SSML babble"""
    out = []
    for tok in re.findall(r"[A-Za-z']+|[^A-Za-z']+", line):
        if re.match(r"[A-Za-z']", tok):
            m = babble_word(tok)
            loud = tok.isupper() and len(tok) > 1
            out.append(f'<prosody pitch="x-high" volume="x-loud" rate="fast">{m}</prosody>' if loud else m)
        else:
            out.append(html.escape(tok))
    return "<speak>" + "".join(out) + "</speak>"


# ---- Yoruba: syllables (a vowel with the consonants before it, or a lone n or m with a tone), each on its tone ----
YV = {"a": "a", "e": "e", "ẹ": "eh", "i": "i", "o": "o", "ọ": "aw", "u": "u"}
TONE = {"\u0301": "+35%", "\u0300": "-30%"}  # (acute high, grave low; no mark, mid)


def yoruba(line):
    """a Yoruba line as SSML babble, each syllable's pitch on its tone mark"""
    out = []
    for tok in re.findall(r"\w(?:\w|[\u0300-\u036f'-])*|\W+", unicodedata.normalize("NFC", line)):
        if not re.match(r"\w", tok):
            out.append(html.escape(tok))
            continue
        d = unicodedata.normalize("NFD", tok.lower())
        sy = []
        for c, v, marks in re.findall(r"([^aeiou\u0300-\u036f]*?)([aeiou]|(?<![aeiou])[nm](?=[\u0300\u0301]))([\u0300-\u036f]*)", d):
            base = unicodedata.normalize("NFC", v + ("\u0323" if "\u0323" in marks else ""))
            pitch = next((TONE[m] for m in marks if m in TONE), "+0%")
            k = soft(re.sub(r"[\u0300-\u036f]", "", c)[-1:]) if c else ""
            sy.append(f'<prosody pitch="{pitch}">{k}{YV.get(base, "m" if v in "nm" else "a")}</prosody>')
        out.append(" ".join(sy) or "m")
    return "<speak>" + " ".join(out) + "</speak>"


def has_tones(line):
    return any(ch in unicodedata.normalize("NFD", line) for ch in "\u0300\u0301\u0323")


# ---- rendering ----
def espeak(data, voice, text, wav, ssml=False, speed=175, amp=110):
    cmd = ["espeak-ng", "--path", data, "-v", "en-us+" + voice, "-s", str(speed), "-a", str(amp), "-w", wav]
    subprocess.run(cmd + (["-m"] if ssml else []) + [text], check=True)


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
    for v in BABBLE:
        voices[v] = L["merchants"]["all"]
    for who, v in YORUBA.items():
        voices[who] = [t for t in L["merchants"][who] if has_tones(t)]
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
            if name == "justin":
                parts = justin(data, d, line)
            else:
                raw, cut = os.path.join(d, "r.wav"), os.path.join(d, "c.wav")
                ssml = yoruba(line) if name in YORUBA else babble(line)
                espeak(data, YORUBA.get(name) or BABBLE[name], ssml, raw, ssml=True)
                trim(raw, cut)
                parts = [cut]
            save(parts, d, os.path.join(OUT, f"{name}-{n}.mp3"))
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
