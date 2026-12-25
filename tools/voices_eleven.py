# Vertont js/lines.js über ElevenLabs (überschreibt sounds/voice). Aufruf: ELEVENLABS_API_KEY=... python3 tools/voices_eleven.py
# Der Schlüssel gehört nie ins Repository und nie in die Web-App.
import json, os, urllib.request
from lines import ROOT, key, lines

API = 'https://api.elevenlabs.io/v1'
HEAD = {'Content-Type': 'application/json', 'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'proxy')}
call = lambda url, data=None: urllib.request.urlopen(urllib.request.Request(API + url, data and json.dumps(data).encode(), HEAD), timeout=60).read()

voices = json.loads(call('/voices'))['voices']
def pick(gender):
    fit = [v for v in voices if v.get('labels', {}).get('gender') == gender]
    fit.sort(key=lambda v: (v.get('labels', {}).get('accent') != 'american', not any(w in json.dumps(v).lower() for w in ('rough', 'gravel', 'husky', 'raspy', 'southern'))))
    return fit[:3]
cast = {f'{p}{i + 1}': v for p, g in (('m', 'male'), ('f', 'female')) for i, v in enumerate(pick(g))}
for slot, v in cast.items():
    print(slot, v['name'])
    out = os.path.join(ROOT, 'sounds/voice', slot); os.makedirs(out, exist_ok=True)
    for cat, text in lines():
        mp3 = call(f"/text-to-speech/{v['voice_id']}?output_format=mp3_22050_32", {'text': text, 'model_id': 'eleven_multilingual_v2', 'voice_settings': {'stability': 0.30, 'style': 0.70, 'similarity_boost': 0.75}})
        open(f'{out}/{key(text)}.mp3', 'wb').write(mp3)
