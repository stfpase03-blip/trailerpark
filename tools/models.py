# Packt die Rohmodelle aus dem Zweig "material" (als JSON, siehe tools/README.md) in kleine Dateien fürs Handy.
# Aufruf: python3 tools/models.py <roh-ordner>
import sys, json, glob, os, numpy as np
import fast_simplification as fs
from scipy.spatial import cKDTree
from shapely.geometry import Polygon
from shapely.ops import unary_union
import mapbox_earcut as ec
RAW = sys.argv[1]; HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAINT, WOOD, METAL, LEAF, SIDING, RIBS, GLOSS, WALL, GLASS = range(9)
HOUSE = {'Main': ('#ffffff', WALL), 'Bricks': ('#b4b4b4', WALL), 'Light': ('#efe9da', PAINT), 'Dark': ('#565b61', METAL), 'RoofBricks': ('#8a4536', RIBS), 'Wood': ('#8a5a34', WOOD),
         'DarkWood': ('#5a3a26', WOOD), 'Glass': ('#3c5a70', GLASS), 'Windows': ('#f0f1ee', PAINT), 'White': ('#e4e5e2', PAINT), 'Black': ('#34373c', METAL), 'DarkBrown': ('#4a3426', WOOD)}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
chunks, off = [], 0
def push(a):
    global off
    b = a.tobytes(); b += b'\0' * (-len(b) % 4); at = off; chunks.append(b); off += len(b); return at
def kind_of(name, h):
    r, g, b = [v / 255 for v in rgb(h)]; mx, mn = max(r, g, b), min(r, g, b); l = (mx + mn) / 2; s = 0 if mx == mn else (mx - mn) / (1 - abs(2 * l - 1) + 1e-6)
    n = name.lower()
    if 'wood' in n or (r > g > b and .12 < s < .7 and l < .55): return WOOD
    if 'metal' in n: return METAL
    return PAINT
def simplify(P, F, target):
    if len(F) <= target: return P, F
    u, inv = np.unique(np.round(P, 4), axis=0, return_inverse=True); F2 = inv.reshape(-1)[F]
    F2 = F2[(F2[:, 0] != F2[:, 1]) & (F2[:, 1] != F2[:, 2]) & (F2[:, 0] != F2[:, 2])]
    if len(F2) <= target or len(F2) < 12: return u, F2
    p, f = fs.simplify(u.astype(np.float32), F2.astype(np.int32), target_reduction=float(1 - target / len(F2)))
    return p, f
def far(T, mat, small=.5, tol=.12):
    """Fernansicht: ebene Flächen zusammenfassen, Kleinkram weglassen"""
    n = np.cross(T[:,1]-T[:,0], T[:,2]-T[:,0]); L = np.linalg.norm(n,axis=1); ok = L>1e-7; T=T[ok]; n=n[ok]/L[ok,None]; mat=mat[ok]
    groups={}
    for i in range(len(T)):
        k=(mat[i],*np.round(n[i]*12).astype(int),int(round(float(n[i]@T[i].mean(0))/.07))); groups.setdefault(k,[]).append(i)
    out=[]
    for k,ids in groups.items():
        N=n[ids].mean(0); N/=np.linalg.norm(N); u=np.cross(N,[0,1,0]) if abs(N[1])<.9 else np.cross(N,[1,0,0]); u/=np.linalg.norm(u); v=np.cross(N,u); d=float(np.mean(T[ids].reshape(-1,3)@N))
        ps=[]
        for i in ids:
            p=Polygon(np.stack([T[i]@u,T[i]@v],1)); 
            if p.area>1e-6: ps.append(p.buffer(.004,join_style=2))
        if not ps: continue
        U=unary_union(ps); U=U.buffer(.05,join_style=2).buffer(-.05,join_style=2).simplify(tol)
        for g in getattr(U,'geoms',[U]):
            if g.is_empty or g.area<small: continue
            w=g.minimum_rotated_rectangle; b=g.bounds; thin=g.area/max(b[2]-b[0],b[3]-b[1])
            if thin<.16: continue
            rings=[np.array(g.exterior.coords)[:-1]]+[np.array(r.coords)[:-1] for r in g.interiors if Polygon(r).area>.35]
            V=np.concatenate(rings); ends=np.cumsum([len(r) for r in rings]).astype(np.uint32); idx=ec.triangulate_float64(V,ends).reshape(-1,3)
            P=V[:,:1]*u+V[:,1:]*v+N*d; t=P[idx]; q=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); f=(q@N)<0; t[f]=t[f][:,::-1]
            out.append((g.area,len(t),t,np.repeat(N[None],len(t)*3,0).reshape(-1,3,3),np.full(len(t),k[0])))
    return np.concatenate([o[2] for o in out]),np.concatenate([o[3] for o in out]),np.concatenate([o[4] for o in out])
def pack(pos, nor, mat, table, limit=None, low=None):
    """pos (n*3,3) lose Dreiecke; mat je Dreieck; table[mat] = (farbe, art)"""
    out = {}
    T = pos.reshape(-1, 3, 3)
    def store(tri, nrm, m):
        col = np.array([rgb(table[i][0]) + (table[i][1],) for i in range(len(table))], np.uint8)[np.repeat(m, 3)]
        p = tri.reshape(-1, 3); q = np.round((p - lo) / size * 65535).astype(np.uint16); n = np.clip(np.round(nrm.reshape(-1, 3) * 127), -127, 127).astype(np.int8)
        key = np.concatenate([q, (n // 6).astype(np.uint16), col.astype(np.uint16)], 1)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
        assert len(first) < 65536
        return {'v': int(len(first)), 'i': int(len(inv)), 'pos': push(q[first]), 'nor': push(n[first]), 'col': push(col[first]), 'idx': push(inv.astype(np.uint16))}
    lo = pos.min(0); size = np.maximum(pos.max(0) - lo, 1e-6)
    def reduced(k):
        a, b, c = [], [], []
        for m in np.unique(mat):
            t = T[mat == m]; P = t.reshape(-1, 3); want = max(8, int(len(t) * k))
            p, f = simplify(P, np.arange(len(P)).reshape(-1, 3), want); tt = p[f]
            n = np.cross(tt[:, 1] - tt[:, 0], tt[:, 2] - tt[:, 0]); L = np.linalg.norm(n, axis=1); ok = L > 1e-9; n = n[ok] / L[ok, None]; tt = tt[ok]
            a.append(tt); b.append(np.repeat(n[:, None], 3, 1)); c.append(np.full(len(tt), m))
        return np.clip(np.concatenate(a), lo, lo + size), np.concatenate(b), np.concatenate(c)
    if limit and len(T) > limit: t, n, m = reduced(limit / len(T)); out['hi'] = store(t, n, m)
    else: out['hi'] = store(T, nor.reshape(-1, 3, 3), mat)
    if low == 'eben': t, n, m = far(T, mat); t = np.clip(t, lo, lo + size); out['lo'] = store(t, n, m)
    elif low: t, n, m = reduced(low); out['lo'] = store(t, n, m)
    out['min'] = [round(float(v), 4) for v in lo]; out['size'] = [round(float(v), 4) for v in size]
    return out
load = lambda f: json.load(open(f))
def joined(meshes):
    tab, P, N, M = [], [], [], []
    for m in meshes:
        base = len(tab); tab += m['mats']; P.append(np.array(m['pos']).reshape(-1, 3)); N.append(np.array(m['nor']).reshape(-1, 3)); M.append(np.array(m['mat']) + base)
    return np.concatenate(P), np.concatenate(N), np.concatenate(M), tab
models = {}
for f in sorted(glob.glob(RAW + '/m_*.json')):
    path = os.path.basename(f)[2:-5]; grp, name = path.split('~')[0], path.split('~')[-1]; sub = path.split('~')[1]
    if grp == 'gebaeude-umfaerbbar':
        P, N, M, tab = joined(load(f)); name = 'haus_' + name.replace('_Mat', '').lower()
        P *= .033
        models[name] = pack(P, N, M, [HOUSE[t[0]] for t in tab], low='eben')
    elif grp == 'moebel' and sub != 'serie-einfach' and sub != 'saeulen':
        P, N, M, tab = joined(load(f)); name = {'serie-detailreich': 'fein_'}.get(sub, '') + name.lower()
        if max(P.max(0) - P.min(0)) <= 0: continue
        models[name] = pack(P, N, M, [(t[1], kind_of(*t)) for t in tab], limit=900)
        models[name]['grp'] = sub
    elif grp == 'fahrzeuge':
        ms = load(f); wheels = {}
        paint = {'Cop': 'White', 'NormalCar1': 'Blue', 'NormalCar2': 'LightBlue', 'SUV': 'White', 'SportsCar': 'Orange', 'SportsCar2': 'White', 'Taxi': 'Yellow'}[name]
        front = np.mean([np.array(m['pos']).reshape(-1, 3)[:, 1].mean() for m in ms if 'Front' in m['name']])
        def conv(m):  # z oben -> y oben, vorne = +z, Meter
            r = dict(m); P = np.array(m['pos']).reshape(-1, 3); Q = np.array(m['nor']).reshape(-1, 3); s = 1 if front > 0 else -1
            turn = lambda a: np.stack([-a[:, 0] * s, a[:, 2], a[:, 1] * s], 1)
            r['pos'] = turn(P) * .0106; r['nor'] = turn(Q); return r
        ms = [conv(m) for m in ms]
        CAR = {'Windows': ('#26323c', GLOSS), 'Black': ('#1b1c20', PAINT), 'Grey': ('#8b9096', METAL), 'Headlights': ('#fff0c0', GLOSS), 'WhiteLights': ('#fff6e0', GLOSS), 'TailLights': ('#e0261c', GLOSS), 'BlueLights': ('#1f5bff', GLOSS)}
        table = lambda tab: [('#ffffff', WALL) if t[0] == paint else CAR.get(t[0], ('#d8d8d4' if t[0] == 'White' else '#a8aeb4', GLOSS)) for t in tab]
        body = [m for m in ms if 'Wheel' not in m['name']]; P, N, M, tab = joined(body); base = min(np.array(m['pos'])[:, 1].min() for m in ms)
        P[:, 1] -= base; models['auto_' + name.lower()] = pack(P, N, M, table(tab), low=.2)
        e = models['auto_' + name.lower()]; e['wheels'] = []
        for m in ms:
            if 'Wheel' not in m['name']: continue
            P, N, M, tab = joined([m]); P[:, 1] -= base; c = (P.min(0) + P.max(0)) / 2; k = 'rad_' + m['name'].lower()
            models[k] = pack(P - c, N, M, table(tab), limit=500); e['wheels'].append([k, *[round(float(v), 3) for v in c], int('Front' in m['name'])])
    elif name.startswith('Sign_') or name in ('CasinoSign', 'AC_Unit', 'Staircase'):
        P, N, M, tab = joined(load(f)); print(name, tab, (P.max(0) - P.min(0)).round())
        models['teil_' + name.lower()] = pack(P * .033, N, M, [(t[1] if t[1] != '#ffffff' else '#d8a02a', PAINT) for t in tab], limit=700)
# ---- Tiere: Einzelbilder statt Skelett, sehr sparsam
animals = {}
HEIGHT = {'Deer': 1.75, 'Stag': 2.3, 'Wolf': 1.15, 'Fox': .72, 'Cow': 1.75, 'Horse': 2.25, 'Husky': .95, 'ShibaInu': .78, 'Bull': 1.85, 'Donkey': 1.7}
for f in sorted(glob.glob(RAW + '/a_*.json')):
    name = os.path.basename(f)[2:-5]; d = load(f); fr = [(k, np.array(p).reshape(-1, 3)) for k, ps in d['frames'].items() for p in ps]
    base = fr[0][1]; m = np.repeat(np.array(d['mat']), 3)
    _, first, inv = np.unique(np.concatenate([np.round(base, 1), m[:, None]], 1), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    k = HEIGHT[name] / (base[:, 1].max() - base[:, 1].min()); allp = np.stack([p[first] for _, p in fr]) * k; allp[..., 1] -= allp[0, :, 1].min()
    n = np.zeros((len(first), 3)); t = allp[0][inv].reshape(-1, 3, 3); fn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    for c in range(3): np.add.at(n, inv.reshape(-1, 3)[:, c], fn)
    n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; lo = allp.reshape(-1, 3).min(0); size = allp.reshape(-1, 3).max(0) - lo
    count = {}; 
    for kk, _ in fr: count[kk] = count.get(kk, 0) + 1
    animals[name.lower()] = {'v': len(first), 'i': len(inv), 'min': lo.round(4).tolist(), 'size': size.round(4).tolist(), 'clips': [[kk, c, round(d.get(kk + '_d', 1), 3)] for kk, c in count.items()],
        'pos': push(np.round((allp - lo) / size * 65535).astype(np.uint16)), 'nor': push(np.round(n * 127).astype(np.int8)), 'col': push(np.array([rgb(d['mats'][i][1]) for i in m[first]], np.uint8)), 'idx': push(inv.astype(np.uint16))}
out = HERE + '/models/world'; os.makedirs(out, exist_ok=True)
json.dump({'models': models, 'animals': animals}, open(out + '/world.json', 'w'), separators=(',', ':')); open(out + '/world.bin', 'wb').write(b''.join(chunks))
print(len(models), 'Modelle', len(animals), 'Tiere', off // 1024, 'KB')
# ---- Figuren
chunks.clear(); off = 0
BONES = [b['n'] for b in json.load(open(HERE + '/anims/skeleton.json'))['bones']]
def bone(n):
    if n in BONES: return BONES.index(n)
    s = n[-2:]; return BONES.index(('ball' if 'ball' in n else 'hand') + s)
def mesh(m): return np.array(m['pos']).reshape(-1, 3), np.array(m['nor']).reshape(-1, 3), np.array(m['col'], float).reshape(-1, 4) / 255, np.array(m['idx']).reshape(-1, 3)
def store(P, N, C, F, extra=None):
    r = {'v': len(P), 'i': F.size, 'pos': push(P.astype(np.float32)), 'nor': push(np.round(np.clip(N, -1, 1) * 127).astype(np.int8)), 'col': push(np.round(np.clip(C, 0, 1) * 255).astype(np.uint8)), 'idx': push(F.astype(np.uint16))}
    r.update(extra or {}); return r
def less(P, N, C, F, target):
    p, f = simplify(P, F, target); d, j = cKDTree(P).query(p, k=3); w = 1 / (d + 1e-5); w /= w.sum(1)[:, None]
    n = (N[j] * w[..., None]).sum(1); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
    return p, n, (C[j] * w[..., None]).sum(1), f, j[:, 0]
fig = {'bones': {}, 'body': {}, 'hair': {}}
for key, name in (('m', 'Superhero_Male_FullBody'), ('f', 'Superhero_Female_FullBody')):
    d = load(f'{RAW}/fig_{name}.json'); by = {b['n']: b for b in d['bones']}
    fig['bones'][key] = [{'t': [round(v, 5) for v in by[n]['t']], 'q': [round(v, 6) for v in by[n]['q']]} for n in BONES]
    parts = {('eyes' if m['name'] == 'Eyes' else 'brows' if 'brow' in m['name'].lower() else 'body'): m for m in d['meshes']}
    P, N, C, F = mesh(parts['body']); M = parts['body']; SI = np.array([bone(n) for n in M['si']]).reshape(-1, 4); SW = np.array(M['sw']).reshape(-1, 4)
    W = np.zeros((len(P), len(BONES)))
    for k in range(4): np.add.at(W, (np.arange(len(P)), SI[:, k]), SW[:, k])
    head = W[:, BONES.index('Head')] > .5; face = head & (P[:, 2] > .03)
    skin = np.median(C[face][:, :3], 0); print(key, 'Haut', skin.round(2), len(F))
    # Zähne und Mundhöhle weglassen, sie blitzen sonst durch die Lippen
    pale = head & (C[:, :3].min(1) / C[:, :3].max(1) > .74) & (C[:, :3].mean(1) > .4) & (P[:, 2] > .03); inner = head & (P[:, 2] > .03) & (C[:, :3].mean(1) < .12)
    F = F[~((pale | inner)[F].any(1))]; print('ohne Zähne', len(F))
    C[:, :3] = np.clip(C[:, :3] / skin * .8, .35, .86)
    p, n, c, f, j = less(P, N, C, F, 6000); w = W[j]
    # Kleidung: geglättete, leicht aufgeblasene Fassung derselben Punkte
    nb = [set() for _ in p]
    for a, b, e in f: nb[a] |= {b, e}; nb[b] |= {a, e}; nb[e] |= {a, b}
    q = p.astype(float).copy()
    for _ in range(4): q += .5 * (np.array([q[list(s)].mean(0) if s else q[i] for i, s in enumerate(nb)]) - q)
    fn = np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]]); qn = np.zeros_like(q)
    for k in range(3): np.add.at(qn, f[:, k], fn)
    qn /= np.linalg.norm(qn, axis=1)[:, None] + 1e-9
    keep = np.maximum(0, ((p - q) * qn).sum(1))[:, None]; q = q + qn * (keep * .8 + .011)
    top = np.argsort(-w, axis=1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw /= tw.sum(1)[:, None]
    fig['body'][key] = store(p, n, c[:, :3], f, {'si': push(top.astype(np.uint8)), 'sw': push(np.round(tw * 255).astype(np.uint8)), 'cloth': push(q.astype(np.float32)), 'clothn': push(np.round(qn * 127).astype(np.int8))})
    for part, tris in (('eyes', 400), ('brows', 260)):
        P, N, C, F = mesh(parts[part]); p, n, c, f, _ = less(P, N, C, F, tris) if part == 'brows' else (P, N, C, F, 0); fig['body'][key][part] = store(p, n, c[:, :3], f); print(part, len(f))
    hp = np.array(mesh(M)[0])[head]; fig['body'][key]['skull'] = [hp.min(0).round(4).tolist(), hp.max(0).round(4).tolist()]
for f in glob.glob(RAW + '/fig_Hair_*.json'):
    P, N, C, F = mesh(load(f)['meshes'][0]); l = C[:, :3].mean(1, keepdims=True); C[:, :3] = np.clip(l / l.mean(), .55, 1.5) * .66
    p, n, c, t, _ = less(P, N, C, F, 1000); fig['hair'][os.path.basename(f)[9:-5].lower()] = store(p, n, c[:, :3], t)
json.dump(fig, open(HERE + '/anims/figures.json', 'w'), separators=(',', ':')); open(HERE + '/anims/figures.bin', 'wb').write(b''.join(chunks)); print('Figuren', off // 1024, 'KB', list(fig['hair']))
