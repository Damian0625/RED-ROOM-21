#!/usr/bin/env python3
"""Build a self-contained CC0 sample bank. Python 3 + ffmpeg, internet for downloads."""
import argparse, base64, io, json, pathlib, re, subprocess, tempfile, urllib.request, zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
CASINO = "https://opengameart.org/sites/default/files/kenney_casino-audio.zip"
JAZZ = "https://opengameart.org/sites/default/files/ruskerdax_-_moil.mp3"

def get(url):
    request = urllib.request.Request(url, headers={"User-Agent": "RED-ROOM-21 asset importer/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()

def encode(data, duration=None):
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-vn", "-ac", "1", "-ar", "24000"]
    if duration:
        cmd += ["-t", str(duration)]
    cmd += ["-c:a", "libmp3lame", "-b:a", "64k", "-f", "mp3", "pipe:1"]
    result = subprocess.run(cmd, input=data, capture_output=True, check=True).stdout
    if not result:
        raise ValueError("Empty audio")
    return "data:audio/mpeg;base64," + base64.b64encode(result).decode("ascii")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--casino", type=pathlib.Path, help="Local Kenney ZIP")
    parser.add_argument("--jazz", type=pathlib.Path, help="Local Ruskerdax MP3")
    parser.add_argument("--coin", type=pathlib.Path, help="Local Breviceps CC0 coin WAV; optional")
    args = parser.parse_args()
    assets = {}
    with zipfile.ZipFile(io.BytesIO(args.casino.read_bytes() if args.casino else get(CASINO))) as archive:
        files = sorted(n for n in archive.namelist() if n.lower().endswith(".ogg"))
        cards = [n for n in files if "card" in pathlib.PurePosixPath(n).name.lower()]
        chips = [n for n in files if "chip" in pathlib.PurePosixPath(n).name.lower()]
        if not cards or not chips:
            raise ValueError("Missing card/chip files in verified Kenney ZIP")
        def select(names, words, fallback=0):
            return next((n for n in names if any(w in pathlib.PurePosixPath(n).name.lower() for w in words)), names[min(fallback,len(names)-1)])
        choices = {"card":select(cards,["slide","place","cardplace"]), "shuffle":select(cards,["shuffle"],1), "flip":select(cards,["flip"],2), "chip":select(chips,["lay","drop","place"])}
        for key, name in choices.items():
            assets[key] = encode(archive.read(name))
            print(key, name)
    assets["jazz"] = encode(args.jazz.read_bytes() if args.jazz else get(JAZZ))
    if args.coin:
        assets["coin"] = encode(args.coin.read_bytes(), 0.6)
    target=ROOT/"audio"/"samples.js"
    target.write_text("/* CC0 samples: see audio/LICENSES.md */\nwindow.RR_AUDIO_SAMPLES = "+json.dumps(assets,separators=(",",":"))+";\n", encoding="utf-8")
    print("Saved",len(assets),"samples",target.stat().st_size,"bytes")

if __name__ == "__main__":
    main()
