# Vertont js/lines.js mit amerikanischen Piper-Stimmen (pip install piper-tts).
# Aufruf: python3 tools/voices.py <Ordner mit den entpackten Modellen>
import os, subprocess, sys, tempfile, wave
from piper import PiperVoice, SynthesisConfig
from lines import ROOT, key, lines

# Modell, Tonhöhe: etwas tiefer und rauer
VOICES = {'m1': ('joe-medium', 0.93), 'm2': ('norman-medium', 0.92), 'm3': ('bryce-medium', 0.95),
          'f1': ('kristin-medium', 0.96), 'f2': ('amy-medium', 0.94), 'f3': ('kathleen-low', 0.97)}
for v, (name, pitch) in VOICES.items():
    d = os.path.join(sys.argv[1], name)
    voice = PiperVoice.load(os.path.join(d, [f for f in os.listdir(d) if f.endswith('.onnx')][0]))
    out = os.path.join(ROOT, 'sounds/voice', v); os.makedirs(out, exist_ok=True)
    for cat, text in lines():
        if os.path.exists(f'{out}/{key(text)}.mp3'): continue
        with tempfile.NamedTemporaryFile(suffix='.wav') as f:
            # hohe Streuung = lebendiger, weniger monoton
            with wave.open(f.name, 'wb') as w: voice.synthesize_wav(text, w, syn_config=SynthesisConfig(noise_scale=0.85, noise_w_scale=1.0, length_scale=1.05))
            rate = voice.config.sample_rate
            fx = (f'silenceremove=start_periods=1:start_threshold=-45dB,asetrate={int(rate * pitch)},aresample={rate},atempo={min(1.12, 1 / pitch):.3f},'
                  'highpass=f=80,equalizer=f=1800:t=q:w=1:g=3,asoftclip=type=tanh:threshold=0.6,loudnorm=I=-17:TP=-2')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-af', fx, '-ar', '24000', '-b:a', '48k', f'{out}/{key(text)}.mp3'], check=True)
    print(v, 'fertig')
