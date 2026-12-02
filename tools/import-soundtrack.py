#!/usr/bin/env python3
"""Import only the soundtrack. Existing sound effects/ambience are untouched."""
import base64, json, pathlib, subprocess, tempfile, urllib.request, urllib.parse
ROOT=pathlib.Path(__file__).resolve().parents[1]
TRACKS={
 "music_dusk":("iamoneabe","Night Shift","https://opengameart.org/content/night-shift","nightshift.mp3"),
 "music_club":("wipics","City Loop","https://opengameart.org/content/city-loop-0","city-loop.mp3"),
 "jazz":("Ruskerdax","Moil","https://opengameart.org/content/moil","ruskerdax_-_moil.mp3"),
 "music_lounge":("Fupi / Jason Shaw","Bird in Hand Night","https://opengameart.org/content/bird-in-hand-night","bird_in_hand_night.ogg")
}
def download(url):
 req=urllib.request.Request(url,headers={"User-Agent":"RR21 soundtrack importer/1.0"})
 with urllib.request.urlopen(req,timeout=60) as response:
  return response.read(25*1024*1024)
def source(page,filename):
 url="https://opengameart.org/sites/default/files/"+urllib.parse.quote(filename)
 try:
  return download(url)
 except Exception:
  import re, html
  doc=download(page).decode("utf-8",errors="replace")
  for href in re.findall(r'href=["\x27]([^"\x27]+)["\x27]',doc):
   link=urllib.parse.urljoin(page,html.unescape(href))
   if urllib.parse.urlparse(link).hostname=="opengameart.org" and urllib.parse.unquote(urllib.parse.urlparse(link).path).endswith("/"+filename):
    return download(link)
  raise RuntimeError("No matching audio asset: "+filename)
def main():
 bank={}
 for key,(author,title,page,filename) in TRACKS.items():
  data=source(page,filename)
  with tempfile.TemporaryDirectory() as d:
   src=pathlib.Path(d)/filename
   src.write_bytes(data)
   duration=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=nw=1:nk=1",str(src)],text=True))
   length=min(duration,45)
   if length<5: raise ValueError("Too short: "+filename)
   audio=subprocess.check_output(["ffmpeg","-v","error","-i",str(src),"-vn","-t",str(length),"-af",f"afade=t=in:st=0:d=0.15,afade=t=out:st={length-.35}:d=0.35","-ac","1","-ar","24000","-c:a","libmp3lame","-b:a","48k","-f","mp3","pipe:1"])
   if len(audio)<1000: raise ValueError("Invalid soundtrack: "+filename)
   bank[key]="data:audio/mpeg;base64,"+base64.b64encode(audio).decode("ascii")
   print(key,title,len(audio),"bytes")
 dest=ROOT/"audio"/"music.js"
 dest.write_text("/* CC0 soundtrack excerpts; see audio/LICENSES.md */\nwindow.RR_AUDIO_SAMPLES=Object.assign(window.RR_AUDIO_SAMPLES||{},"+json.dumps(bank,separators=(",",":"))+");\n",encoding="utf-8")
if __name__=="__main__":main()
