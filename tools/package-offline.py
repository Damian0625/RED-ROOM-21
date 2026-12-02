#!/usr/bin/env python3
"""Build a self-contained offline test edition without modifying the source game."""
import pathlib, re, zipfile, hashlib
root=pathlib.Path(__file__).resolve().parents[1]
out=root/"dist"
out.mkdir(exist_ok=True)
html=(root/"index.html").read_text(encoding="utf-8")
def embed(m):
    p=root/m.group(1)
    if not p.is_file(): raise FileNotFoundError(p)
    js=p.read_text(encoding="utf-8")
    # HTML parser must never see a literal script closing tag inside the source.
    js=re.sub(r"</script",lambda m:r"<\/script",js,flags=re.I)
    return "<script>\n"+js+"\n</script>"
html,count=re.subn(r'<script\s+src="([^"]+)"\s*>\s*</script>',embed,html)
assert count>=14, count
assert not re.search(r'<script\b[^>]*\bsrc=',html,re.I)
game=out/"RED_ROOM_21.html"
game.write_text(html,encoding="utf-8")
readme="""RED ROOM 21 — wersja testowa offline
1. Rozpakuj ZIP.
2. Na Windows/macOS/Linux otwórz RED_ROOM_21.html w Chrome, Edge lub Safari.
3. Na telefonie: otwórz stronę przez Safari/Chrome z lokalnego serwera.
   Na komputerze w katalogu rozpakowanego ZIP uruchom:
       python -m http.server 8765
   Na iPhonie połączonym z tą samą siecią Wi-Fi otwórz:
       http://ADRES_IP_KOMPUTERA:8765/RED_ROOM_21.html
   Zatrzymaj serwer po teście (Ctrl+C). Nie przekierowuj portu na routerze.
   Podgląd HTML w aplikacji Pliki iOS może nie wykonywać JavaScript.
4. Kliknij ROZDAJ lub włącz dźwięk w ustawieniach; przeglądarka wymaga gestu użytkownika.
5. Sprawdź karierę, menu, tryb grupowy, dźwięki i animacje.
   Zapis gry jest lokalny dla adresu/plików danej przeglądarki.
   Gra używa wyłącznie wirtualnej waluty.
Wersja testowa: mimika i gesty krupierek nie są jeszcze pełną animacją postaci.
"""
(out/"START.txt").write_text(readme,encoding="utf-8")
(out/"LICENCJE_AUDIO.md").write_text((root/"audio/LICENSES.md").read_text(encoding="utf-8"),encoding="utf-8")
with zipfile.ZipFile(out/"RED_ROOM_21_test.zip","w",compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for name in ["RED_ROOM_21.html","START.txt","LICENCJE_AUDIO.md"]:
        z.write(out/name,name)
for name in ["RED_ROOM_21.html","RED_ROOM_21_test.zip"]:
    p=out/name
    print(name,p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest())
