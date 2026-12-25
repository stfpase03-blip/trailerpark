# Liest die Dialoge aus js/lines.js (für die Vertonungs-Skripte)
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def key(t):
    h = 2166136261
    for c in t: h = ((h ^ ord(c)) * 16777619) & 0xffffffff
    return '%08x' % h

def lines():
    q = r"'((?:[^'\\]|\\.)*)'"
    src = open(os.path.join(ROOT, 'js/lines.js'), encoding='utf-8').read()
    for cat, body in re.findall(r"^  (\w+): \[(.*)\],$", src, re.M):
        for en, _ in re.findall(rf"d\({q}, {q}\)", body): yield cat, en.replace("\\'", "'")
