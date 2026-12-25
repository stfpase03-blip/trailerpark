# Vertont js/lines.js mit deutschen Piper-Stimmen (pip install piper-tts). Aufruf: python3 -I tools/voices.py <Modellordner>
import os, re, subprocess, sys, tempfile, wave
from piper import PiperVoice, SynthesisConfig
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = sys.argv[1]
EMO = {'neutral': 4, 'angry': 1, 'drunk': 3, 'amused': 0}
ANGRY = {'angry', 'thief', 'owner', 'mugger', 'gangwarn', 'caught', 'alarm', 'cop', 'call'}
DRUNK = {'chat', 'homeless', 'wake', 'ahh'}
VOICES = {'m1': 'thorsten-medium', 'm2': 'karlsson-low', 'm3': 'thorsten_emotional-medium', 'f1': 'kerstin-low', 'f2': 'ramona-low', 'f3': 'eva_k-x_low'}

def key(t):
    h = 2166136261
    for c in t: h = ((h ^ ord(c)) * 16777619) & 0xffffffff
    return '%08x' % h

src = open(os.path.join(ROOT, 'js/lines.js'), encoding='utf-8').read().split('export function')[0]
lines = [(cat, t) for cat, body in re.findall(r"^  (\w+): \[(.*)\],$", src, re.M) for t in re.findall(r"'((?:[^'\\]|\\.)*)'", body)]
for v, name in VOICES.items():
    d = os.path.join(MODELS, name)
    onnx = [f for f in os.listdir(d) if f.endswith('.onnx')][0]
    voice = PiperVoice.load(os.path.join(d, onnx))
    out = os.path.join(ROOT, 'sounds/voice', v); os.makedirs(out, exist_ok=True)
    for cat, text in lines:
        path = f'{out}/{key(text)}.mp3'
        if os.path.exists(path): continue
        sid = EMO['angry' if cat in ANGRY else 'drunk' if cat in DRUNK else 'amused' if cat in ('buy', 'jobdone') else 'neutral'] if v == 'm3' else 0
        with tempfile.NamedTemporaryFile(suffix='.wav') as f:
            with wave.open(f.name, 'wb') as w: voice.synthesize_wav(text, w, syn_config=SynthesisConfig(speaker_id=sid if v == 'm3' else None))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-17:TP=-2', '-ar', '24000', '-b:a', '40k', path], check=True)
    print(v, len(lines))
