# Holt die benötigten Modelle aus dem "Stylized Nature MegaKit" (Quaternius, CC0)
# Aufruf: python3 -I tools/nature.py <entpackter Ordner>/glTF
import json, struct, sys, pathlib
from PIL import Image

src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / 'models/nature'
MODELS = 'CommonTree_3 CommonTree_5 Pine_1 Pine_2 Pine_5 Bush_Common Bush_Common_Flowers Rock_Medium_1 Rock_Medium_2 Rock_Medium_3 Grass_Common_Short Grass_Wispy_Tall Flower_3_Group Flower_4_Group'.split()
TEX = {'Bark_NormalTree': ('bark.jpg', 256), 'Leaves_NormalTree_C': ('leaf.png', 512), 'Leaf_Pine_C': ('pine.png', 512),
       'Rocks_Diffuse': ('rock.jpg', 512), 'Flowers': ('flowers.png', 512), 'Leaves': ('leaves.png', 512)}
SIZE = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}
N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def read(g, data, i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]
    fmt = '<' + SIZE[a['componentType']] * N[a['type']]
    step = v.get('byteStride') or struct.calcsize(fmt)
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    return [struct.unpack_from(fmt, data, off + k * step) for k in range(a['count'])]

blob, info = bytearray(), {}
def put(fmt, values):
    while len(blob) % 4: blob.append(0)
    at = len(blob); blob.extend(struct.pack('<%d%s' % (len(values), fmt), *values)); return at

for name in MODELS:
    g = json.loads((src / (name + '.gltf')).read_text())
    assert not any(k in n for n in g['nodes'] for k in ('rotation', 'scale', 'translation', 'matrix')), name
    data = (src / g['buffers'][0]['uri']).read_bytes()
    parts = []
    for mesh in g['meshes']:
        for p in mesh['primitives']:
            mat = g['materials'][p['material']]
            tex = mat['pbrMetallicRoughness'].get('baseColorTexture')
            uri = pathlib.Path(g['images'][g['textures'][tex['index']]['source']]['uri']).stem if tex else ''
            pos = [c for v in read(g, data, p['attributes']['POSITION']) for c in v]
            nor = [round(c * 127) for v in read(g, data, p['attributes']['NORMAL']) for c in v]
            uv = [c for v in read(g, data, p['attributes']['TEXCOORD_0']) for c in v]
            idx = [v[0] for v in read(g, data, p['indices'])]
            assert len(pos) // 3 < 65536
            parts.append({'tex': TEX[uri][0] if uri in TEX else '', 'mat': mat['name'], 'verts': len(pos) // 3, 'tris': len(idx) // 3,
                          'pos': put('f', pos), 'nor': put('b', nor), 'uv': put('f', uv), 'idx': put('H', idx)})
    info[name] = parts

out.mkdir(parents=True, exist_ok=True)
(out / 'nature.bin').write_bytes(blob)
(out / 'nature.json').write_text(json.dumps(info, separators=(',', ':')))
for stem, (file, size) in TEX.items():
    im = Image.open(src / (stem + '.png'))
    if file.endswith('.jpg'): im.convert('RGB').resize((size, size), Image.LANCZOS).save(out / file, quality=82)
    else: im.convert('RGBA').resize((size, size), Image.LANCZOS).save(out / file, optimize=True)
(out / 'LIZENZ.txt').write_text('Modelle und Texturen: "Stylized Nature MegaKit" (Standard) von Quaternius, https://quaternius.com\nLizenz: CC0 1.0 (gemeinfrei), https://creativecommons.org/publicdomain/zero/1.0/\n')
print(len(blob), {k: sum(p['tris'] for p in v) for k, v in info.items()})
