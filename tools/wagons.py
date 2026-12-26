"""Packt die Wohnwagen (mint.gg, CC0) aus dem Zweig "material": Geometrie in eine Datei, Farbe als kleines Bild.
Aufruf: python3 tools/wagons.py <Ordner material/wohnwagen>"""
import sys, json, struct, io, os, numpy as np
from PIL import Image
src, out = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'models', 'wagen'); os.makedirs(out, exist_ok=True)
T = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
info, blob = {}, b''
for f in sorted(os.listdir(src)):
    if not f.endswith('.glb'): continue
    d = open(os.path.join(src, f), 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = N[a['type']]; t = np.dtype(T[a['componentType']]); st = v.get('byteStride') or t.itemsize * k; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        r = np.stack([np.frombuffer(B, t, k, o + q * st) for q in range(a['count'])]).astype(np.float32)
        return r / np.iinfo(t).max if a.get('normalized') else r
    p = j['meshes'][0]['primitives'][0]; P, UV = acc(p['attributes']['POSITION']), acc(p['attributes']['TEXCOORD_0']); I = acc(p['indices']).astype(np.uint16).ravel()
    NO = acc(p['attributes']['NORMAL'])
    m = j['materials'][p['material']]['pbrMetallicRoughness']; im = j['images'][j['textures'][m['baseColorTexture']['index']]['source']]; v = j['bufferViews'][im['bufferView']]
    name = f[:-4]; Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB').save(os.path.join(out, name + '.jpg'), quality=84)
    lo, hi = P.min(0), P.max(0); q = np.round((P - lo) / (hi - lo) * 65535).astype(np.uint16); parts = [q, np.round(NO * 127).astype(np.int8), np.round(np.clip(UV, 0, 1) * 65535).astype(np.uint16), I]
    e = {'v': len(P), 'i': len(I), 'min': lo.tolist(), 'size': (hi - lo).tolist()}
    for key, a in zip(('pos', 'nor', 'uv', 'idx'), parts): blob += b'\0' * (-len(blob) % 4); e[key] = len(blob); blob += a.tobytes()
    info[name] = e; print(name, e['v'], e['i'] // 3, UV.min(), UV.max())
open(os.path.join(out, 'wagen.bin'), 'wb').write(blob); json.dump(info, open(os.path.join(out, 'wagen.json'), 'w')); print(len(blob) // 1024, 'KB')
