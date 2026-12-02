# RED ROOM 21 audio
The built-in Web Audio sounds and instrumental sequences are original procedural assets. No external requests are needed during gameplay.
The optional sample bank is currently empty until the importer succeeds.
## Verified CC0 sources
- Kenney, 54 Casino sound effects: https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips — cards/chips; CC0.
- Ruskerdax, Moil: https://opengameart.org/content/moil — CC0; Red Room and VIP jazz.
- Breviceps, Coin sounds: https://freesound.org/people/Breviceps/sounds/458399/ — CC0; original download requires login. Use --coin with a locally downloaded file.
CC0 text: https://creativecommons.org/publicdomain/zero/1.0/
## Import
Run from the repository with Python 3 and ffmpeg:
`python3 tools/import-audio.py`
Or use local downloads: `python3 tools/import-audio.py --casino casino.zip --jazz moil.mp3 --coin coins.wav`.
Commit the resulting audio/samples.js. GitHub Actions "Import CC0 audio" can prepare and upload the sample bank as an artifact.
Review the selected sounds by listening before release. Missing samples fall back to procedural sounds; no audio is downloaded while playing.
