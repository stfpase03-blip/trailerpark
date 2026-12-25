# Erzeugt sounds/ASSETS.md: welche Dateien das Spiel erwartet und wonach man sucht
import os, re
from lines import ROOT
src = open(os.path.join(ROOT, 'js/audio.js'), encoding='utf-8').read()
N = {k: int(v) for k, v in re.findall(r'(\w+): (\d+)', re.search(r'const N = \{(.*?)\};', src, re.S).group(1))}
# Name: (wofür, Suchbegriff Pixabay, Suchbegriff Freesound)
A = {
 'car_idle': ('Auto Leerlauf (Schleife)', 'car engine idle', 'v8 engine idle loop'), 'car_drive': ('Auto Fahren (Schleife)', 'car driving engine', 'car engine constant rpm loop'),
 'car_start': ('Auto anlassen', 'car engine start', 'old car ignition start'), 'car_horn': ('Hupe', 'car horn', 'old truck horn'),
 'brake_squeal': ('Bremsenquietschen', 'tire screech', 'car brake squeal'), 'gravel_tires': ('Reifen auf Schotter (Schleife)', 'car on gravel', 'tyres gravel road loop'),
 'moped_start': ('Mofa anlassen', 'scooter start', 'moped kickstart'), 'moped_idle': ('Mofa Leerlauf (Schleife)', 'moped idle', 'two stroke idle loop'), 'moped_drive': ('Mofa/Motorrad fahren (Schleife)', 'scooter driving', 'two stroke moped ride loop'),
 'gravel_step': ('Schritte Schotter', 'footsteps gravel', 'footstep gravel single'), 'asphalt_step': ('Schritte Asphalt', 'footsteps concrete', 'footstep asphalt single'),
 'grass_step': ('Schritte Gras', 'footsteps grass', 'footstep grass single'), 'metal_step': ('Schritte im Wohnwagen', 'footsteps metal floor', 'footstep metal hollow single'), 'wood_step': ('Schritte Holzboden', 'footsteps wood', 'footstep wooden floor single'),
 'dog_bark': ('Hund', 'dog barking distant', 'dog bark single'), 'cat_meow': ('Katze', 'cat meow', 'cat meow single'), 'crickets': ('Grillen am Abend (Schleife)', 'crickets night', 'cicadas evening loop'),
 'bird': ('Vögel', 'bird chirp', 'songbird single call'), 'crow': ('Krähe', 'crow caw', 'crow caw single'), 'flap': ('Flügelschlag', 'bird wings flapping', 'wing flap'),
 'fly_buzz': ('Fliegen an Mülltonnen (Schleife)', 'fly buzzing', 'flies swarm loop'), 'tin_roof': ('Blechdach im Wind', 'metal sheet rattle', 'corrugated iron wind rattle'),
 'radio': ('Musik aus dem Wohnwagen (Schleife)', 'country music radio', 'old radio country muffled'), 'tv': ('Fernseher (Schleife)', 'tv static talking', 'television through wall'),
 'wind': ('Wind (Schleife)', 'wind ambience', 'light wind loop'), 'rain': ('Regen (Schleife)', 'rain loop', 'rain on roof loop'), 'thunder': ('Donner', 'thunder', 'thunder rumble'),
 'campfire': ('Lagerfeuer/Tonnenfeuer (Schleife)', 'campfire crackling', 'fire barrel loop'), 'police_siren': ('Polizeisirene', 'police siren usa', 'police siren short'),
}
rows = []
for n, c in N.items():
    files = f'`{n}.mp3`' if c == 0 else f'`{n}_1.mp3` … `{n}_{c}.mp3`' if c > 1 else f'`{n}_1.mp3`'
    words = n.replace('_', ' ')
    what, px, fs = A.get(n, ('Aktion/Treffer: ' + words, words + ' sound', words + ' single'))
    rows.append((n not in A, what, files, px, fs))
rows.sort(key=lambda r: (r[0], list(A.values()).index(next((v for v in A.values() if v[0] == r[1]), list(A.values())[0]))))
missing = [f for n, c in N.items() for f in ([f'{n}.mp3'] if c == 0 else [f'{n}_{i+1}.mp3' for i in range(c)]) if not os.path.exists(os.path.join(ROOT, 'sounds/sfx', f))]
assert not missing, missing
md = ['# Sound-Dateien', '', 'Alle Dateien liegen in `sounds/sfx/`. Eigene Aufnahme mit **gleichem Namen** hineinlegen, fertig. MP3, mono, kurz; Schleifen 2–10 Sekunden (die Nahtstelle blendet das Spiel selbst).', '', '| Wofür | Dateien | Pixabay Audio | Freesound.org |', '|---|---|---|---|']
md += [f'| {w} | {f} | {p} | {s} |' for _, w, f, p, s in rows]
md += ['', 'Bei Freesound auf die Lizenz **CC0** filtern.', '', 'Stimmen liegen in `sounds/voice/<m1|m2|m3|f1|f2|f3>/<Kennung>.mp3` und werden mit `tools/voices.py` (Piper) oder `tools/voices_eleven.py` (ElevenLabs) erzeugt.', '']
open(os.path.join(ROOT, 'sounds/ASSETS.md'), 'w', encoding='utf-8').write('\n'.join(md))
