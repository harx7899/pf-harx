"""Builds the hero (consistent likeness across kid, grad, dev home hoodie, and work/hub puffer) from the CC0 MakeHuman base mesh.
Soft 3D animated-feature sculpt: smooth UV-mapped flowing hair ribbons, smooth UV-mapped feathered beard shell,
clean sculpted dental arches, warm medium-brown skin with soft fade gradient, thin wire-frame glasses.
Coordinates: metres, y up, +z is the way he faces, his left is +x."""
import bmesh, json, math, random, struct, sys, os
import numpy as np
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree

SP = os.environ.get('FILM3D_WORK', os.path.expanduser('~/film3d-work')).rstrip('/') + '/'
MH = SP + 'mh/'
T = SP + 'mhx/r/makehuman/data/targets/'

co0 = []
groups = {}
g = ''
with open(MH + 'base.obj') as fh:
    for l in fh:
        if l[:2] == 'v ':
            co0.append([float(x) for x in l.split()[1:4]])
        elif l[:2] == 'g ':
            g = l.split()[1]
        elif l[:2] == 'f ':
            groups.setdefault(g, []).append([int(t.split('/')[0]) - 1 for t in l.split()[1:]])
co0 = np.array(co0) * 0.1
N = len(co0)

_c = {}
def tgt(p):
    if p not in _c:
        d = np.zeros((N, 3))
        path = T + p + '.target'
        with open(path) as fh:
            for l in fh:
                if not l.strip() or l[0] == '#':
                    continue
                i, x, y, z = l.split()
                d[int(i)] = [float(x) * 0.1, float(y) * 0.1, float(z) * 0.1]
        _c[p] = d
    return _c[p]

BONES = [('hips', None), ('spine1', 'hips'), ('spine2', 'spine1'), ('chest', 'spine2'), ('neck', 'chest'), ('head', 'neck')]
for s in 'LR':
    BONES += [('eye' + s, 'head'), ('clav' + s, 'chest'), ('uarm' + s, 'clav' + s), ('larm' + s, 'uarm' + s), ('hand' + s, 'larm' + s)]
    for k in range(1, 6):
        BONES += [(f'f{k}a{s}', 'hand' + s), (f'f{k}b{s}', f'f{k}a{s}')]
    BONES += [('uleg' + s, 'hips'), ('lleg' + s, 'uleg' + s), ('foot' + s, 'lleg' + s), ('toe' + s, 'foot' + s)]
BI = {b: i for i, (b, _) in enumerate(BONES)}

def mapb(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''
    b = n[:-2] if s else n
    if b in ('root', 'pelvis'): return 'hips'
    if b in ('spine05', 'spine04'): return 'spine1'
    if b in ('spine03', 'spine02', 'breast'): return 'spine2'
    if b == 'spine01': return 'chest'
    if b.startswith('neck'): return 'neck'
    for a, c in (('clavicle', 'clav'), ('shoulder', 'clav'), ('upperarm', 'uarm'), ('lowerarm', 'larm'),
                 ('wrist', 'hand'), ('metacarpal', 'hand'), ('upperleg', 'uleg'), ('lowerleg', 'lleg'),
                 ('foot', 'foot'), ('toe', 'toe')):
        if b.startswith(a): return c + s
    if b.startswith('finger'): return f"f{b[6]}{'a' if b[-1] == '1' else 'b'}{s}"
    if b == 'eye': return 'eye' + s
    return 'head'

W0 = np.zeros((N, len(BONES)))
for b, l in json.load(open(MH + 'default_weights.mhw'))['weights'].items():
    for i, w in l:
        W0[i, BI[mapb(b)]] += w
W0 /= np.maximum(W0.sum(1, keepdims=True), 1e-6)
SK = json.load(open(MH + 'default.mhskel'))

HEADJ = {'hips': 'root', 'spine1': 'spine05', 'spine2': 'spine03', 'chest': 'spine01', 'neck': 'neck01', 'head': 'head'}
for s in 'LR':
    HEADJ.update({
        'eye' + s: 'eye.' + s, 'clav' + s: 'clavicle.' + s, 'uarm' + s: 'upperarm01.' + s,
        'larm' + s: 'lowerarm01.' + s, 'hand' + s: 'wrist.' + s, 'uleg' + s: 'upperleg01.' + s,
        'lleg' + s: 'lowerleg01.' + s, 'foot' + s: 'foot.' + s, 'toe' + s: 'toe2-1.' + s
    })
    for k in range(1, 6):
        HEADJ[f'f{k}a{s}'] = f'finger{k}-1.{s}'
        HEADJ[f'f{k}b{s}'] = f'finger{k}-2.{s}'

def srgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])

def ss(a, b, x):
    t = np.clip((x - a) / np.maximum(b - a, 1e-9), 0, 1)
    return t * t * (3 - 2 * t)

class Boy:
    def __init__(s, age, headk, fade_amount=0.0, stubble_amount=0.0):
        s.r = random.Random(7)
        s.fade_amount = fade_amount
        s.stubble_amount = stubble_amount
        P = co0.copy()
        # Balanced South Asian male facial plane
        for eth, w in (('caucasian', 0.42), ('african', 0.28), ('asian', 0.30)):
            P += tgt(f'macrodetails/{eth}-male-child') * w * (1 - age) + tgt(f'macrodetails/{eth}-male-young') * w * age
        P += tgt('macrodetails/universal-male-child-averagemuscle-averageweight') * (1 - age) + tgt('macrodetails/universal-male-young-averagemuscle-averageweight') * age
        # Soft animated-feature appeal: slightly enlarged warm expressive eyes & cheeks, grounded nose/jaw
        for n, w in (
            ('eyes/%s-eye-scale-incr', 1.24 if age > 0.3 else 1.38),
            ('eyes/%s-eye-height2-incr', 0.42),
            ('eyes/%s-eye-corner2-up', 0.12),
            ('eyes/%s-eye-eyefold-down', 0.08 * age),
            ('cheek/%s-cheek-volume-incr', 0.32 + 0.18 * (1 - age)),
            ('cheek/%s-cheek-bones-incr', 0.14 * age),
            ('ears/%s-ear-scale-decr', 0.08),
            ('ears/%s-ear-flap-decr', 0.18),
        ):
            for q in 'lr':
                P += tgt(n % q) * w
        # Soft oval-rounded head with friendly masculine chin
        P += tgt('head/head-oval') * (0.34 * age + 0.14 * (1 - age))
        P += tgt('head/head-round') * (0.14 * age + 0.40 * (1 - age))
        P += tgt('head/head-square') * (0.16 * age)
        P += tgt('head/head-age-decr') * (0.30 * (1 - age) + 0.14 * age)
        P += tgt('forehead/forehead-scale-vert-decr') * 0.16
        # Owner's nose: straight medium bridge, soft rounded slightly downward tip, defined nostrils
        P += tgt('nose/nose-width2-incr') * 0.16
        P += tgt('nose/nose-nostrils-width-incr') * 0.24
        P += tgt('nose/nose-point-width-incr') * 0.20
        P += tgt('nose/nose-point-down') * 0.14
        P += tgt('nose/nose-scale-depth-incr') * 0.08
        # Friendly grounded chin & jaw
        P += tgt('chin/chin-width-incr') * (0.20 * age + 0.08 * (1 - age))
        P += tgt('chin/chin-height-incr') * (0.04 * age)
        P += tgt('chin/chin-prominent-incr') * (0.06 * age)
        # Wide friendly mouth & natural soft South Asian lips
        P += tgt('mouth/mouth-scale-horiz-incr') * 0.18
        P += tgt('mouth/mouth-upperlip-volume-incr') * 0.14
        P += tgt('mouth/mouth-lowerlip-volume-incr') * 0.20
        P += tgt('mouth/mouth-angles-up') * 0.16

        J = {k: P[v].mean(0) for k, v in SK['joints'].items()}
        jt = {b: J[SK['bones'][h]['head']] for b, h in HEADJ.items()}
        nk = jt['neck'] * 0.25 + jt['head'] * 0.75
        def grow(X):
            k = 1 + (headk - 1) * ss(nk[1] - 0.035, nk[1] + 0.035, X[..., 1:2])
            return nk + (X - nk) * k
        hd = (P[:, 1] > nk[1] - 0.05) & (np.abs(P[:, 0]) < 0.17 + 0.05 * age)
        P[hd] = grow(P[hd])
        s.hscale = headk
        for b in jt:
            if b in ('head', 'eyeL', 'eyeR'):
                jt[b] = grow(jt[b])
        body = sorted({i for f in groups['body'] for i in f})
        y0 = P[body, 1].min()
        P[:, 1] -= y0
        for b in jt:
            jt[b] = jt[b] - np.array([0, y0, 0])
        s.P = P
        s.J = jt
        s.age = age
        s.meshes = []
        s.H = P[body, 1].max()

        # Warm, joyful, toothy smile morph with bright open eyes (minimal lid slit!)
        U = 'expression/units/caucasian/'
        s.morph = {}
        expr_defs = dict(
            blink=[('eye-left-closure', 1.0), ('eye-right-closure', 1.0)],
            smile=[
                ('mouth-corner-puller', 0.42),
                ('mouth-retraction', 0.22),
                ('mouth-part-later', 0.36),
                ('mouth-open', 0.04),
                ('eye-left-slit', 0.08),
                ('eye-right-slit', 0.08),
            ],
            open=[('mouth-open', 0.62)],
            browup=[('eyebrows-left-up', 0.85), ('eyebrows-right-up', 0.85)],
            sad=[('eyebrows-left-inner-up', 0.90), ('eyebrows-right-inner-up', 0.90), ('mouth-depression', 0.72)],
            browdown=[('eyebrows-left-down', 0.85), ('eyebrows-right-down', 0.85)],
        )
        for name, L in expr_defs.items():
            s.morph[name] = sum(tgt(U + a) * w for a, w in L) * headk

        s.eye = {}
        for q, S in (('l', 'L'), ('r', 'R')):
            idx = sorted({i for f in groups[f'helper-{q}-eye'] for i in f})
            p = P[idx]
            s.eye[S] = ((p.min(0) + p.max(0)) / 2, (p.max(0) - p.min(0)).max() / 2)

        hp = P[(P[:, 1] > s.J['eyeL'][1] - 0.01) & (np.abs(P[:, 0]) < 0.16 * s.hscale)]
        s.skull_top = float(P[:, 1].max())
        s.skull_c = V((0, float(s.J['eyeL'][1] * 0.56 + s.skull_top * 0.44), float((hp[:, 2].min() + hp[:, 2].max()) / 2)))
        s.skull_r = float(s.skull_top - s.skull_c.y)

    # ---- mesh helpers
    def take(s, faces):
        ids = sorted({i for f in faces for i in f})
        m = {v: k for k, v in enumerate(ids)}
        return np.array(ids), s.P[ids].copy(), [[m[i] for i in f] for f in faces]

    def bm(s, ids, P, F):
        b = bmesh.new()
        lay = b.verts.layers.int.new('src')
        vs = []
        dl = b.verts.layers.deform.new('d')
        for i, p in zip(ids, P):
            v = b.verts.new(p)
            v[lay] = int(i)
            for k in np.nonzero(W0[i] > 1e-3)[0]:
                v[dl][int(k)] = float(W0[i, k])
            vs.append(v)
        for f in F:
            try:
                b.faces.new([vs[i] for i in f])
            except ValueError:
                pass
        b.normal_update()
        return b

    def out(s, name, b, colour, morphs=None, uvs=None, normals=None, alpha_override=None, radial_center=None):
        bmesh.ops.triangulate(b, faces=b.faces[:])
        b.verts.ensure_lookup_table()
        b.verts.index_update()
        b.normal_update()
        P = np.array([v.co[:] for v in b.verts])
        if radial_center is not None:
            rc = np.array([radial_center.x, radial_center.y, radial_center.z])
            rv = P - rc
            rv /= np.maximum(np.linalg.norm(rv, axis=1, keepdims=True), 1e-6)
            fn = np.array([v.normal[:] for v in b.verts])
            # Guarantee outward-facing silky normals even after triangulation (kills sawtooth shading!)
            flip = (fn * rv).sum(1, keepdims=True) < 0
            fn = np.where(flip, -fn, fn)
            Nn = 0.25 * fn + 0.75 * rv
            Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-6)
        elif normals is not None:
            Nn = np.array(normals)
        else:
            Nn = np.array([v.normal[:] for v in b.verts])
        F = np.array([[v.index for v in f.verts] for f in b.faces])
        dl = b.verts.layers.deform.active
        W = np.zeros((len(P), len(BONES)))
        for v in b.verts:
            for k, w in v[dl].items():
                W[v.index, k] = w
        C = colour(P, Nn) if callable(colour) else np.tile(colour, (len(P), 1))
        m_dict = dict(name=name, P=P, N=Nn, F=F, W=W, C=np.clip(C, 0, 1), M=morphs or {})
        if uvs is not None:
            m_dict['UV'] = np.asarray(uvs, dtype=np.float32)
        if alpha_override is not None:
            m_dict['AO'] = np.clip(alpha_override, 0, 1)
        s.meshes.append(m_dict)
        return m_dict

    def rigid(s, b, bone):
        dl = b.verts.layers.deform.active or b.verts.layers.deform.new('d')
        for v in b.verts:
            v[dl][BI[bone]] = 1.0
        return b

    # ---- hairline & beard masks
    def hair_edge(s, d):
        az = math.atan2(d.x, d.z)
        el = math.asin(max(-1.0, min(1.0, d.y)))
        a = abs(az)
        if s.fade_amount > 0.4:
            # High mid skin fade above the ears; slightly lower forehead hairline to frame brows cleanly
            if a < 0.72:
                lo = 0.34 + 0.03 * math.cos(az * 3.0)
            elif a < 1.25:
                t = (a - 0.72) / 0.53
                lo = 0.34 + (0.20 - 0.34) * t
            elif a < 1.85:
                t = (a - 1.25) / 0.60
                lo = 0.20 + (0.04 - 0.20) * t
            else:
                t = min(1.0, (a - 1.85) / 1.29)
                lo = 0.04 - 0.28 * t
        else:
            # Full soft schoolboy cut framing sides & nape naturally (no bald side shave!)
            if a < 0.74:
                lo = 0.30 + 0.03 * math.cos(az * 4.0)
            elif a < 1.18:
                lo = 0.30 - (a - 0.74) * 0.58
            elif a < 1.78:
                lo = -0.02
            elif a > 2.08:
                lo = -0.38
            else:
                lo = -0.02 - (a - 1.78) * 1.20
        return el - lo

    def fade_mask(s, PP):
        if s.fade_amount <= 0.01:
            return np.zeros(len(PP))
        c = np.array([s.skull_c.x, s.skull_c.y, s.skull_c.z])
        v = PP - c
        ln = np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-6)
        d = v / ln
        az = np.abs(np.arctan2(d[:, 0], d[:, 2]))
        el = np.arcsin(np.clip(d[:, 1], -1.0, 1.0))
        # High skin-fade band above ears tapering smoothly up from skin -> buzz stubble -> full hair
        top = np.where(az < 0.72, 0.44, np.where(az < 1.25, 0.44 - (az - 0.72) / 0.53 * 0.16, np.where(az < 1.85, 0.28 - (az - 1.25) / 0.60 * 0.14, 0.14 - (az - 1.85) / 1.29 * 0.20)))
        bot = np.where(az < 0.92, 0.34, np.where(az < 1.48, -0.26, np.where(az < 2.15, -0.38, -0.54)))
        grad = ss(bot - 0.08, np.minimum(top, bot + 0.34), el)
        in_region = ss(0.70, 0.94, az)
        # Connected sideburn taper running smoothly from hair into ear-front sideburn
        temple = ss(0.88, 1.12, az) * (1.0 - ss(1.40, 1.58, az)) * ss(-0.82, -0.08, el) * (1.0 - ss(0.32, 0.54, el)) * 0.78
        back_keep = ss(1.62, 1.92, az) * ss(-0.62, -0.15, el) * (1.0 - ss(0.12, 0.36, el)) * 0.78
        return np.clip(np.maximum(np.maximum(grad * in_region, temple), back_keep) * s.fade_amount, 0.0, 1.0)

    def mouth(s):
        if not hasattr(s, '_m'):
            ids = np.array(sorted({i for f in groups['body'] for i in f}))
            l = np.linalg.norm(tgt('expression/units/caucasian/mouth-eversion')[ids], axis=1)
            Q = s.P[ids[l > 0.48 * l.max()]]
            s._m = (Q.mean(0), (Q[:, 0].max() - Q[:, 0].min()) / 2, Q[:, 1].min(), Q[:, 1].max())
        return s._m

    def beardmask(s, P, soft=1.0):
        c, w, lo, hi = s.mouth()
        e, _ = s.eye['L']
        hc = s.J['head'][2]
        k = s.hscale
        d = e[1] - c[1]
        ax = np.abs(P[:, 0])
        az = np.arctan2(ax, P[:, 2] - hc)
        sideburn_az = 1.48
        # Connected full moustache sweeping past BOTH mouth corners into the jawline beard (zero gap!)
        cheek_front = hi + d * 0.25 - np.clip(ax / (w * 1.65), 0, 1) ** 1.35 * d * 0.14
        cheek_side = c[1] + d * 0.05 + np.clip((az - 0.56) / (sideburn_az - 0.56), 0, 1) ** 1.45 * (e[1] - c[1] - d * 0.12)
        cheek = np.where(ax < w * 1.62, cheek_front, cheek_side)
        q = 0.0080 * soft * k
        up = 1.0 - ss(-q, q, P[:, 1] - cheek)
        chin_bot = lo - d * 0.88
        jaw_bot = chin_bot + np.clip((az - 0.46) / 1.04, 0, 1) ** 1.30 * d * 0.82
        nk = ss(-q * 2.2, q * 2.6, P[:, 1] - jaw_bot)
        back = 1.0 - ss(sideburn_az - 0.14, sideburn_az + 0.06, az)
        nose_clear = 1.0 - ss(hi + d * 0.22, hi + d * 0.36, P[:, 1]) * (1.0 - ss(w * 0.48, w * 0.82, ax))
        # Tight elliptical mouth opening so moustache hugs neatly right above the upper lip without pinching smile corners
        lip_rx = w * 1.18
        lip_ry = (hi - lo) * 0.72
        lip_d = np.sqrt((ax / lip_rx) ** 2 + ((P[:, 1] - c[1]) / np.maximum(lip_ry, 1e-4)) ** 2)
        lip_open = ss(0.86, 1.18, lip_d)
        soul = np.exp(-((ax / (w * 0.30)) ** 2 + ((P[:, 1] - (lo - d * 0.18)) / (d * 0.22)) ** 2)) * 0.90
        front_only = ss(-0.01 * k, 0.03 * k, P[:, 2] - (hc - 0.03 * k))
        below_eye = 1.0 - ss(e[1] - d * 0.30, e[1] - d * 0.05, P[:, 1])
        m = np.maximum(up * lip_open, soul * (P[:, 1] < lo + 0.001)) * nk * back * nose_clear * front_only * below_eye
        return np.clip(m, 0.0, 1.0)

    # ---- body parts
    def skin(s, cover, tone='9c6d51', sock=None):
        ids, P, F = s.take(groups['body'])
        h0 = cover(P, W0[ids])
        ids, P, F = s.take([[int(ids[i]) for i in f] for f in F if min(h0[i] for i in f) < 0.94])
        b = s.bm(ids, P, F)
        b.verts.ensure_lookup_table()
        hid = cover(P, W0[ids])
        if sock:
            tz = s.J['toeL'][2] - 0.004
            T_ = [v for v in b.verts if v.co.y < 0.09 and v.co.z > tz]
            for _ in range(20):
                nv = {v: v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), V()) / len(v.link_edges), 0.5) for v in T_}
                for v, q in nv.items():
                    v.co = q
            b.normal_update()
            for v in T_:
                v.co += v.normal * 0.006 * float(ss(tz, tz + 0.02, np.array(v.co.z)))
            for v in b.verts:
                if v.co.y < sock:
                    v.co += v.normal * 0.0025
        for v in b.verts:
            if hid[v.index] > 0:
                v.co -= v.normal * float(hid[v.index]) * 0.014

        lip = np.linalg.norm(tgt('expression/units/caucasian/mouth-eversion')[ids], axis=1)
        lip = ss(0.48, 0.84, lip / max(lip.max(), 1e-5))
        m_c, _, m_lo, m_hi = s.mouth()
        in_lips_y = (1.0 - ss(m_c[1] + (m_hi - m_c[1]) * 0.52, m_hi + 0.001 * s.hscale, P[:, 1])) * ss(m_lo - 0.002 * s.hscale, m_lo + 0.002 * s.hscale, P[:, 1])
        lip *= in_lips_y
        chk = np.linalg.norm(tgt('cheek/l-cheek-volume-incr')[ids] + tgt('cheek/r-cheek-volume-incr')[ids], axis=1)
        chk /= max(chk.max(), 1e-5)
        base = srgb(tone)
        dark = base * np.array([0.84, 0.78, 0.76])
        blush = np.array([0.62, 0.36, 0.33])
        lip_lo = np.array([0.62, 0.38, 0.34])
        lip_hi = np.array([0.56, 0.34, 0.30])
        nose_p = np.array([0.0, s.J['eyeL'][1] * 0.42 + m_c[1] * 0.58, P[:, 2].max() * 0.96])

        def col(PP, NN):
            c = np.tile(base, (len(PP), 1))
            W = W0[ids]
            # Soft rosy cheek warmth + subtle nose tip warmth
            nd = np.linalg.norm((PP - nose_p) * [1.3, 1.5, 1.0], axis=1) / (0.028 * s.hscale)
            nb = (1.0 - ss(0.4, 1.35, nd))[:, None] * 0.16
            c = c * (1 - chk[:, None] * 0.22) + blush * (chk[:, None] * 0.22)
            c = c * (1 - nb) + blush * nb
            # Subtle ear warmth
            er = ss(0.068 * s.hscale, 0.088 * s.hscale, np.abs(PP[:, 0])) * (1 - ss(0.06, 0.11, np.abs(PP[:, 1] - s.J['eyeL'][1])))
            c = c * (1 - er[:, None] * 0.16) + blush * (er[:, None] * 0.16)
            # Soft depth round eye sockets
            for S in 'LR':
                e, r = s.eye[S]
                d = np.linalg.norm((PP - e) * [1, 1.25, 0.75], axis=1) / r
                k = (1 - ss(1.05, 1.9, d))[:, None] * 0.20
                c = c * (1 - k) + dark * k
            # Natural dual-tone lips (ultra subtle warm tint so kid has zero mustache smudge!)
            is_hi = ss(m_c[1] - 0.001, m_c[1] + 0.002, PP[:, 1])[:, None]
            lipc = lip_lo * (1 - is_hi) + lip_hi * is_hi
            c = c * (1 - lip[:, None] * 0.14) + lipc * (lip[:, None] * 0.14)
            # Seamless razor skin-fade buzz gradient above ears & nape
            if s.fade_amount > 0.01:
                fm = s.fade_mask(PP)[:, None]
                buzz = srgb('1c1716')
                c = c * (1 - fm * 0.90) + buzz * (fm * 0.90)
            # Soft under-beard stubble shadow for plush realistic transition
            if s.stubble_amount > 0.01:
                bm_s = s.beardmask(PP, soft=1.9)[:, None] * s.stubble_amount
                stcol = srgb('221916')
                c = c * (1 - bm_s) + stcol * bm_s
            if sock:
                c[PP[:, 1] < sock] = srgb('191c22')
                c[(PP[:, 1] < 0.068) & (PP[:, 2] > s.J['toeL'][2] + 0.012)] = srgb('255ab0')
            hnd = sum(W[:, BI[f'f{k}b{S}']] for S in 'LR' for k in range(1, 6))[:, None]
            c = c * (1 - hnd * 0.10) + blush * (hnd * 0.10)
            return c

        M = {k: d[ids] for k, d in s.morph.items()}
        s.out('skin', b, col, morphs=M)

    def mouth_inner(s):
        """Dark warm oral cavity set WELL BEHIND the teeth so it never pokes through lips."""
        c, w, lo, hi = s.mouth()
        k = s.hscale
        b = bmesh.new()
        b.verts.layers.deform.new('d')
        bmesh.ops.create_uvsphere(b, u_segments=12, v_segments=8, radius=1.0)
        for v in b.verts:
            # Recessed back -0.028m behind lips & sized to stay completely inside the mouth cavity
            v.co = V((c[0] + v.co.x * w * 0.85, c[1] + v.co.y * (hi - lo) * 0.95, c[2] - 0.032 * k + v.co.z * 0.010 * k))
        b.normal_update()
        s.rigid(b, 'head')
        s.out('mouthin', b, srgb('260e0e'))

    def teeth(s):
        """Smooth sculpted curved ivory upper & lower dental arches positioned directly inside the open smile."""
        k = s.hscale
        m_c, m_w, m_lo, m_hi = s.mouth()
        for part, grp in (('teethU', 'helper-upper-teeth'), ('teethL', 'helper-lower-teeth')):
            _, Q, _ = s.take(groups[grp])
            cx = float((Q[:, 0].min() + Q[:, 0].max()) * 0.5)
            y_lo, y_hi = float(Q[:, 1].min()), float(Q[:, 1].max())
            z_front = float(Q[:, 2].max())
            rx = float(Q[:, 0].max() - Q[:, 0].min()) * 0.46
            # Seat teeth cleanly recessed behind lips (natural toothy crescent on smile, zero poke-through or fangs!)
            rx = float(Q[:, 0].max() - Q[:, 0].min()) * (0.42 if part == 'teethU' else 0.37)
            cy = (m_c[1] + 0.0036 * k) if part == 'teethU' else (m_c[1] - 0.0056 * k)
            h_arch = (0.0078 if part == 'teethU' else 0.0062) * k
            rz = 0.022 * k
            z_off = -0.0078 if part == 'teethU' else -0.0094
            b = bmesh.new()
            dl = b.verts.layers.deform.new('d')
            NU, NV = 18, 4
            grid = []
            for j in range(NV + 1):
                v_t = j / NV
                row = []
                for i in range(NU + 1):
                    u_t = i / NU
                    ang = (u_t - 0.5) * 1.48
                    x = cx + math.sin(ang) * rx
                    z = (z_front + z_off * k) - (1.0 - math.cos(ang)) * rz
                    y = cy + (v_t - 0.5) * h_arch + (0.0018 if part == 'teethU' else -0.0006) * (1.0 - math.cos(ang)) * k
                    vert = b.verts.new((x, y, z))
                    vert[dl][BI['head']] = 1.0
                    row.append(vert)
                grid.append(row)
            for j in range(NV):
                for i in range(NU):
                    b.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            b.normal_update()
            uvs = [[i / NU, j / NV] for j in range(NV + 1) for i in range(NU + 1)]
            P_t = np.array([v.co[:] for v in b.verts])
            ms = {}
            if part == 'teethU':
                ms['smile'] = np.tile([0.0, 0.0002 * k, 0.0], (len(P_t), 1))
                ms['open'] = np.tile([0.0, 0.0004 * k, 0.0], (len(P_t), 1))
            else:
                ms['smile'] = np.tile([0.0, -0.0012 * k, -0.0015 * k], (len(P_t), 1))
                ms['open'] = np.tile([0.0, -0.0085 * k, -0.0030 * k], (len(P_t), 1))
            s.out(part, b, srgb('f5f0e6'), morphs=ms, uvs=uvs)

    def lashes(s, colour='150f0d'):
        ids, P, F = s.take(groups['body'])
        b = bmesh.new()
        dl = b.verts.layers.deform.new('d')
        bv = BVHTree.FromPolygons([V(p) for p in P], F)
        n0 = []
        for S, sg in (('L', 1), ('R', -1)):
            e, rad = s.eye[S]
            prev = None
            K = 10
            for j in range(K + 1):
                t = j / K
                x = e[0] + sg * rad * (-0.72 + 1.56 * t)
                y = e[1] + rad * (0.36 + 0.16 * math.sin(math.pi * t) - 0.05 * t)
                h = bv.ray_cast(V((x, y, e[2] + rad * 2.5)), V((0, 0, -1)))
                p = (h[0] + h[1] * 0.0007) if h[0] else V((x, y, e[2] + rad * 0.92))
                w = rad * (0.09 + 0.075 * math.sin(math.pi * t))
                tk = rad * 0.055
                nr = h[1] if h[0] else V((0, 0, 1))
                ring = [
                    b.verts.new(p + V((0, w, 0)) + nr * tk),
                    b.verts.new(p + V((0, -w * 0.45, 0)) + nr * tk * 0.8),
                    b.verts.new(p + V((0, -w * 0.45, 0)) - nr * tk * 0.4),
                    b.verts.new(p + V((0, w, 0)) - nr * tk * 0.4),
                ]
                for v in ring:
                    v[dl][BI['head']] = 1.0
                    n0.append(p)
                if prev:
                    for m in range(4):
                        b.faces.new((prev[m], prev[(m + 1) % 4], ring[(m + 1) % 4], ring[m]))
                prev = ring
        bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
        near = [int(np.argmin(((P - np.array(p)) ** 2).sum(1))) for p in n0]
        M = {k: s.morph[k][ids][near] for k in ('blink', 'smile')}
        s.out('lash', b, srgb(colour), morphs=M)

    def beard(s, colour='1c1614', thickness=1.0):
        """Soft sculpted, UV-mapped, alpha-feathered beard & moustache volume (zero jagged polygon edges!)."""
        ids, P, F = s.take(groups['body'])
        m = s.beardmask(P, soft=1.15)
        # Keep generous padded zone so feathered alpha fades smoothly to 0 on every edge
        F_sel = [f for f in F if max(m[i] for i in f) > 0.03]
        used = sorted({i for f in F_sel for i in f})
        mp = {v: q for q, v in enumerate(used)}
        b = s.bm(ids[used], P[used], [[mp[i] for i in f] for f in F_sel])
        b.verts.ensure_lookup_table()
        b.verts.index_update()
        # Subdivide once for ultra-smooth soft sculpted jaw & cheek curvature!
        bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=1, use_grid_fill=True, smooth=0.8)
        b.verts.ensure_lookup_table()
        b.verts.index_update()
        b.normal_update()

        k = s.hscale
        c_m, w_m, lo_m, hi_m = s.mouth()
        hc = s.J['head'][2]
        # Re-evaluate continuous mask, push softly along normal, compute clean cylindrical UVs & morphs from nearest base vert!
        P_new = np.array([v.co[:] for v in b.verts])
        m_new = s.beardmask(P_new, soft=1.12)
        nn = [v.normal.copy() for v in b.verts]
        for v in b.verts:
            idx = v.index
            mv = float(m_new[idx])
            chin_boost = float(ss(lo_m + 0.004, lo_m - 0.044 * k, np.array(v.co.y))) * float(ss(w_m * 1.4, 0.0, np.array(abs(v.co.x))))
            moust_boost = float(ss(hi_m - 0.004, hi_m + 0.008 * k, np.array(v.co.y))) * float(ss(w_m * 1.35, w_m * 0.15, np.array(abs(v.co.x))))
            # Clean minimum 0.0009m lift prevents Z-fighting on grad's trimmed beard while hugging snugly!
            off = (0.0009 + (0.0018 + 0.0014 * chin_boost + 0.0010 * moust_boost) * (mv ** 0.85) * thickness) * k
            v.co += nn[idx] * off
            if chin_boost > 0.15 and thickness > 0.5:
                v.co.y -= 0.0020 * chin_boost * mv * k * thickness
                v.co.z += 0.0009 * chin_boost * mv * k * thickness

        for _ in range(2):
            nv = {}
            for v in b.verts:
                if v.is_boundary:
                    continue
                nv[v] = v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), V()) / len(v.link_edges), 0.42)
            for v, q in nv.items():
                v.co = q
        b.normal_update()

        P_final = np.array([v.co[:] for v in b.verts])
        # Compute clean hair-flow cylindrical UVs: u wraps ear-to-ear, v runs jaw-bottom -> cheek-top
        az = np.arctan2(P_final[:, 0], np.maximum(P_final[:, 2] - hc, 1e-4))
        uvs = np.stack([
            0.5 + az / 3.0,
            np.clip((P_final[:, 1] - (lo_m - 0.065 * k)) / (0.14 * k), 0.0, 1.0)
        ], axis=1)

        # Nearest original body vertex for exact morph sync (smile, open, sad, browup, browdown)
        P_orig = P[used]
        # Chunked nearest neighbor to avoid huge temp array
        near = np.empty(len(P_final), dtype=np.int32)
        for st_i in range(0, len(P_final), 256):
            blk = P_final[st_i:st_i + 256]
            d2 = ((blk[:, None, :] - P_orig[None, :, :]) ** 2).sum(2)
            near[st_i:st_i + 256] = np.argmin(d2, axis=1)
        orig_idx = ids[used][near]
        M = {a: s.morph[a][orig_idx] for a in ('smile', 'open', 'sad', 'browup', 'browdown')}

        base_c = srgb(colour)
        def bcol(PP, NN):
            gr = ss(lo_m - 0.055 * k, hi_m + 0.02 * k, PP[:, 1])[:, None]
            return base_c * (0.85 + 0.25 * gr)

        # Store smooth density mask in vertex alpha channel so boy.js feathers edges seamlessly!
        s.out('beard', b, bcol, morphs=M, uvs=uvs, alpha_override=m_new)

    def hair(s, colour='1c1614', fringe=1.0, seed=3, style='crop'):
        """Soft sculpted animated-feature hair: smooth crown volume + long flowing UV-mapped tapered ribbons."""
        r = random.Random(seed)
        ids, P, F = s.take(groups['body'])
        bv = BVHTree.FromPolygons([V(p) for p in P], F)
        c = s.skull_c
        R = s.skull_r
        k = s.hscale * (0.88 + 0.12 * s.age)

        def scalp(d):
            return bv.ray_cast(c + d * R * 3.0, -d)

        # 1. Tight smooth under-cap strictly BELOW every lock (eliminates Z-fighting & sawtooth gaps!)
        cap = bmesh.new()
        cap.verts.layers.deform.new('d')
        bmesh.ops.create_icosphere(cap, subdivisions=4, radius=1.0)
        bmesh.ops.delete(cap, geom=[v for v in cap.verts if s.hair_edge(v.co.normalized()) < -0.02], context='VERTS')
        for v in cap.verts:
            d = v.co.normalized()
            h = scalp(d)
            e = s.hair_edge(d)
            taper = float(ss(0.0, 0.28, np.array(e)))
            top_vol = (0.007 if style == 'crop' else 0.006 if style == 'kid' else 0.005) * taper
            v.co = (h[0] if h[0] else c + d * R) + (h[1] or d) * (0.0015 + top_vol) * k
        cap.normal_update()
        cap_uvs = []
        cap_n = []
        for v in cap.verts:
            dv = (v.co - c).normalized()
            cap_uvs.append([0.5 + math.atan2(dv.x, dv.z) / 3.14, max(0.0, min(1.0, dv.y * 0.5 + 0.5))])
            cap_n.append(dv[:])
        s.rigid(cap, 'head')
        s.out('haircap', cap, srgb(colour) * 0.80, uvs=cap_uvs, radial_center=c)

        # 2. Flowing layered tapered hair ribbons (strictly outside haircap, zero eye draping!)
        b = bmesh.new()
        dl = b.verts.layers.deform.new('d')
        col = []
        uvs = []
        norms = []

        def add_lock(d0, dir_bias, length, width, lift_peak, arch_side=0.0, shade=1.0, segs=6):
            h0 = scalp(d0)
            if not h0[0]:
                return
            rings = []
            S = segs
            cur_d = d0.copy()
            for j in range(S + 1):
                t = j / S
                sway_s = math.sin(t * math.pi * 1.1) * arch_side
                hh = scalp(cur_d)
                base_p = hh[0] if hh[0] else c + cur_d * R
                nr = ((hh[1] if hh[0] else cur_d) * 0.45 + cur_d * 0.55).normalized()
                tv = (dir_bias - nr * dir_bias.dot(nr)).normalized()
                sd = nr.cross(tv).normalized()
                prof = math.sin(math.pi * min(1.0, t * 0.86 + 0.14)) ** 0.55
                # Strictly above haircap (base lift 0.011m + smooth crown arch)
                lift = (0.0115 + lift_peak * math.sin(t * math.pi * 0.90)) * k
                q_pos = base_p + nr * lift + sd * sway_s * k
                w_j = max(0.0012, width * prof * k)
                tk_j = w_j * 0.36
                ring = []
                for m_i in range(6):
                    an = m_i * math.pi / 3.0
                    v = b.verts.new(q_pos + sd * math.cos(an) * w_j + nr * math.sin(an) * tk_j)
                    v[dl][BI['head']] = 1.0
                    ring.append(v)
                    sn = (nr * 0.85 + sd * math.cos(an) * 0.22 + nr * math.sin(an) * 0.28).normalized()
                    norms.append(sn[:])
                    # Seamless cyclic U coordinate (0.5 + 0.5*cos -> ZERO 5/6 -> 0 UV wrap spike for bumpMap!)
                    uvs.append([0.5 + 0.48 * math.cos(an), t])
                    col.append(shade * (0.80 + 0.30 * t))
                rings.append(ring)
                cur_d = (cur_d + (tv * 0.92 + sd * arch_side * 1.6) * (length / R / S) * k).normalized()
            for j in range(S):
                for m_i in range(6):
                    b.faces.new((rings[j][m_i], rings[j][(m_i + 1) % 6], rings[j + 1][(m_i + 1) % 6], rings[j + 1][m_i]))

        ga = math.pi * (3 - 5 ** 0.5)
        N_LOCKS = 280 if style == 'crop' else 235
        crown_axis = V((-0.18, 0.92, -0.34)).normalized()
        for i in range(N_LOCKS):
            y = 1 - 2 * (i + 0.5) / N_LOCKS
            if y < -0.18:
                continue
            q = math.sqrt(max(0.0, 1 - y * y))
            a = i * ga
            d = V((q * math.cos(a), y, q * math.sin(a)))
            e = s.hair_edge(d)
            if e < (0.05 if s.fade_amount > 0.4 else 0.03):
                continue
            fl = d - crown_axis * d.dot(crown_axis)
            fl = fl.normalized() if fl.length > 0.05 else V((0.35, 0.0, 1.0)).normalized()
            front = max(0.0, d.z)
            if style == 'crop':
                # Swept up & slightly sideways-forward (matches owner's photos 1-9, stays clean of brow & glasses!)
                sweep = V((0.46 * front + 0.18 * max(0.0, d.y), 0.32 * front + 0.18 * max(0.0, d.y - 0.3), 0.72 * front))
            elif style == 'grad':
                sweep = V((0.46 * front, 0.18 * front, 0.60 * front))
            else:
                sweep = V((0.52 * front, 0.10 * front, 0.64 * front))
            flow = (fl * 0.58 + sweep + V((r.uniform(-0.14, 0.14), r.uniform(-0.06, 0.08), r.uniform(-0.14, 0.14)))).normalized()
            taper_e = float(ss(0.0, 0.25, np.array(e)))
            ln = (0.072 if style == 'crop' else 0.064) * r.uniform(0.84, 1.15) * (1.10 if d.y > 0.55 else 0.72 + 0.28 * taper_e)
            if style == 'grad' and d.y > 0.62:
                ln *= 0.76
            wd = (0.0150 if style == 'crop' else 0.0138) * r.uniform(0.85, 1.16)
            pk = (0.020 if style == 'crop' and d.y > 0.42 else 0.012) * (0.45 + 0.55 * taper_e)
            if style == 'grad' and d.y > 0.62:
                pk *= 0.52
            add_lock(d, flow, ln, wd, pk, arch_side=r.uniform(-0.006, 0.006), shade=r.uniform(0.88, 1.18), segs=6)

        # Textured lifted front fringe sitting cleanly ABOVE the eyebrows & framing forehead!
        fringe_n = 20 if style == 'crop' else 16
        for i in range(fringe_n):
            u = (i / (fringe_n - 1)) * 2.0 - 1.0
            az = u * 0.68
            el = 0.42 + 0.05 * abs(u) + r.uniform(-0.015, 0.025)
            d0 = V((math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el))).normalized()
            flow = V((0.52 - 0.14 * u + r.uniform(-0.08, 0.08), 0.12 + r.uniform(-0.05, 0.06), 0.78)).normalized()
            ln = (0.036 if style == 'crop' else 0.032) * r.uniform(0.84, 1.12)
            wd = 0.0142 * r.uniform(0.86, 1.14)
            pk = (0.015 if style == 'crop' else 0.011) * (1.0 - 0.22 * abs(u))
            add_lock(d0, flow, ln, wd, pk, arch_side=r.uniform(-0.004, 0.004), shade=r.uniform(0.90, 1.16), segs=6)

        bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
        cc = np.array(col)[:, None] * srgb(colour)
        s.out('hair', b, lambda PP, NN: cc, uvs=uvs, radial_center=c)

    def brows(s, colour='1a1412'):
        """Full, expressive, UV-mapped South Asian eyebrows hugging right on the brow ridge."""
        ids, P, F = s.take(groups['body'])
        bv = BVHTree.FromPolygons([V(p) for p in P], F)
        b = bmesh.new()
        dl = b.verts.layers.deform.new('d')
        n0 = []
        uvs = []
        thick_k = 1.18 if s.age > 0.3 else 0.96
        for S, sg in (('L', 1), ('R', -1)):
            e, rad = s.eye[S]
            prev = None
            K = 10
            for j in range(K + 1):
                t = j / K
                x = e[0] + sg * rad * (-1.06 + 2.22 * t)
                y = e[1] + rad * (1.08 + 0.16 * math.sin(math.pi * min(1.0, t * 0.90 + 0.08)) - 0.08 * t)
                h = bv.ray_cast(V((x, y, 0.6)), V((0, 0, -1)))
                p = h[0] + h[1] * 0.0012
                # Naturally rounded inner brow tapering smoothly to outer tail
                w = rad * (0.24 * thick_k * math.sin(math.pi * (0.14 + 0.78 * t)) ** 0.75 * (1.0 - 0.42 * (t ** 1.8)) + 0.018)
                tk = rad * 0.085
                tan = V((sg, 0.08 * (1 - 2 * t), 0)).normalized()
                up = h[1].cross(tan) * sg
                up = up if up.y > 0 else -up
                ring = []
                for m_i in range(6):
                    a = m_i * math.pi / 3
                    v = b.verts.new(p + up * math.cos(a) * w + h[1] * math.sin(a) * tk)
                    v[dl][BI['head']] = 1.0
                    ring.append(v)
                    n0.append(h[0])
                    uvs.append([t, 0.5 + 0.5 * math.cos(a)])
                if prev:
                    for m_i in range(6):
                        b.faces.new((prev[m_i], prev[(m_i + 1) % 6], ring[(m_i + 1) % 6], ring[m_i]))
                else:
                    b.faces.new(ring)
                prev = ring
            b.faces.new(prev[::-1])
        bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
        near = [int(np.argmin(((P - np.array(p)) ** 2).sum(1))) for p in n0]
        M = {k: s.morph[k][ids][near] for k in ('browup', 'sad', 'browdown', 'smile')}
        s.out('brow', b, srgb(colour), morphs=M, uvs=uvs)

    def glasses(s, colour='cbb07a'):
        """Sleek thin champagne-gold wire-frame rectangular glasses matching owner's photos 2 & 4."""
        k = s.hscale
        ids, P, F = s.take(groups['body'])
        e0, r = s.eye['L']
        C = srgb(colour)
        w, h = r * 1.48, r * 1.12
        fz = max(p[2] for p in P if abs(p[1] - e0[1]) < r * 1.2 and abs(p[0] - e0[0]) < r * 1.6) + 0.002 * k
        rim_r = 0.00112 * k
        for sg in (1, -1):
            cx = sg * (e0[0] + r * 0.12)
            cy = e0[1] - r * 0.06
            pts = []
            for a in np.linspace(0, 2 * math.pi, 36, endpoint=False):
                ca, sa = math.cos(a), math.sin(a)
                top_flat = 0.52 if sa > 0 else 0.72
                x = math.copysign(abs(ca) ** top_flat, ca) * w * (1.0 + 0.04 * sa)
                y = math.copysign(abs(sa) ** (0.48 if sa > 0 else 0.70), sa) * h
                pts.append((cx + x, cy + y, fz - abs(cx + x) * 0.17 + 0.005 * k))
            s.tube('glassrim', pts, rim_r, 'head', C, closed=True, seg=6)
            lb = bmesh.new()
            lb.verts.layers.deform.new('d')
            lb.faces.new([lb.verts.new(p) for p in pts])
            lb.normal_update()
            s.rigid(lb, 'head')
            s.out('lens', lb, srgb('ffffff'))
            ear_z = s.J['eyeL'][2] - 0.084 * k
            xo = cx + sg * w
            ew = max(abs(p[0]) for p in P if abs(p[1] - e0[1] - 0.01) < 0.025 and p[2] < e0[2] - 0.02 and p[2] > e0[2] - 0.07) * 0.99
            z0 = fz - abs(xo) * 0.17 + 0.005 * k
            s.tube('glassarm', [
                (xo - sg * 0.001, cy + h * 0.52, z0),
                (xo * 0.55 + sg * ew * 0.45, cy + h * 0.52, z0 - 0.018 * k),
                (sg * ew * 1.00, cy + h * 0.46, z0 - 0.044 * k),
                (sg * ew * 1.00, cy + h * 0.36, ear_z - 0.005 * k),
                (sg * ew * 0.97, cy - h * 0.32, ear_z - 0.028 * k),
            ], rim_r * 0.95, 'head', C, seg=5)
        xi = e0[0] + r * 0.12 - w
        zb = fz - xi * 0.17 + 0.005 * k
        s.tube('glassrim', [(xi, e0[1] + r * 0.22, zb), (xi * 0.35, e0[1] + r * 0.32, zb + 0.003), (-xi * 0.35, e0[1] + r * 0.32, zb + 0.003), (-xi, e0[1] + r * 0.22, zb)], rim_r, 'head', C, seg=5)

    def eyes(s):
        for S in 'LR':
            c, r = s.eye[S]
            b = bmesh.new()
            b.verts.layers.deform.new('d')
            bmesh.ops.create_uvsphere(b, u_segments=26, v_segments=18, radius=r * 1.0)
            for v in b.verts:
                x, y, z = v.co
                v.co = V((x + c[0], y + c[1], z + c[2]))
            s.rigid(b, 'eye' + S)
            m = s.out('eye' + S, b, np.array([1, 1, 1]))
            m['centre'] = [float(x) for x in c]
            m['radius'] = float(r)

    def cloth(s, name, faces, keep, cuts, off, sm, colour, flare=None, rim=0.007, push=None, subdiv=False):
        ids, P, F = s.take(faces)
        W = W0[ids]
        k = keep(P, W)
        F = [f for f in F if min(k[i] for i in f) > 0]
        used = sorted({i for f in F for i in f})
        m = {v: q for q, v in enumerate(used)}
        b = s.bm(ids[used], P[used], [[m[i] for i in f] for f in F])
        for pco, pno, sel in cuts:
            fs = [f for f in b.faces if sel(f.calc_center_median())]
            vs = {v for f in fs for v in f.verts}
            es = {e for f in fs for e in f.edges}
            bmesh.ops.bisect_plane(b, geom=list(vs) + list(es) + fs, plane_co=V(pco), plane_no=V(pno), clear_outer=True, dist=1e-5)
        bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context='VERTS')
        b.normal_update()
        bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4])
        def smooth(iters):
            for _ in range(iters):
                nv = {}
                for v in b.verts:
                    ed = [e for e in v.link_edges if e.is_boundary] if v.is_boundary else v.link_edges
                    if ed:
                        nv[v] = v.co.lerp(sum((e.other_vert(v).co for e in ed), V()) / len(ed), 0.5)
                for v, c_ in nv.items():
                    v.co = c_
        nor = {v: v.normal.copy() for v in b.verts}
        for v in b.verts:
            o = off(v.co) if callable(off) else off
            v.co += nor[v] * o
        smooth(sm)
        if flare:
            for v in b.verts:
                v.co = V(flare(v.co))
        if subdiv:
            bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=1, use_grid_fill=True, smooth=0.6)
            b.normal_update()
            smooth(1)
        b.normal_update()
        if push:
            for v in b.verts:
                v.co += v.normal * push(v.co)
            b.normal_update()
        be = [e for e in b.edges if e.is_boundary]
        dl = b.verts.layers.deform.active
        n_map = {v: v.normal.copy() for e in be for v in e.verts}
        ex = bmesh.ops.extrude_edge_only(b, edges=be)
        nv_list = [x for x in ex['geom'] if isinstance(x, bmesh.types.BMVert)]
        for v in nv_list:
            o = next((e.other_vert(v) for e in v.link_edges if e.other_vert(v) in n_map and (e.other_vert(v).co - v.co).length < 1e-7), None)
            if o is not None:
                for kk, ww in o[dl].items():
                    v[dl][kk] = ww
                v.co -= n_map[o] * rim
        return s.out(name, b, colour)

    def box(s, name, c, size, bone, colour, bev=0.02, seg=3, rot=None, shape=None):
        b = bmesh.new()
        b.verts.layers.deform.new('d')
        bmesh.ops.create_cube(b, size=1)
        for v in b.verts:
            v.co = V([v.co[i] * size[i] for i in range(3)])
        bmesh.ops.bevel(b, geom=b.edges[:] + b.verts[:], offset=bev, segments=seg, profile=0.5, affect='EDGES')
        for v in b.verts:
            if shape:
                v.co = V(shape(v.co))
            if rot:
                v.co = rot @ v.co
            v.co += V(c)
        b.normal_update()
        s.rigid(b, bone)
        return s.out(name, b, colour)

    def tube(s, name, pts, rad, bone, colour, flat=1.0, seg=7, closed=False):
        b = bmesh.new()
        b.verts.layers.deform.new('d')
        pts = [V(p) for p in pts]
        n = len(pts)
        prev = None
        first = None
        up = V((0, 0, 1))
        for i, p in enumerate(pts):
            t = ((pts[(i + 1) % n] if closed or i < n - 1 else p) - (pts[i - 1] if closed or i > 0 else p)).normalized()
            side = t.cross(up)
            side = side.normalized() if side.length > 1e-3 else V((1, 0, 0))
            u = side.cross(t)
            ring = [b.verts.new(p + side * math.cos(a) * rad + u * math.sin(a) * rad * flat) for a in [k * 2 * math.pi / seg for k in range(seg)]]
            if prev:
                for k in range(seg):
                    b.faces.new((prev[k], prev[(k + 1) % seg], ring[(k + 1) % seg], ring[k]))
            first = first or ring
            prev = ring
        if closed:
            for k in range(seg):
                b.faces.new((prev[k], prev[(k + 1) % seg], first[(k + 1) % seg], first[k]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
        s.rigid(b, bone)
        return s.out(name, b, colour)

    def shoes(s, up='20242d', sole='d8dde6', accent='353d4e', lace='181b22'):
        U, So, A = srgb(up), srgb(sole), srgb(accent)
        for S, sg in (('L', 1), ('R', -1)):
            ak, te = s.J['foot' + S], s.J['toe' + S]
            ids = [i for f in groups['body'] for i in f]
            Q = s.P[ids]
            Q = Q[(Q[:, 0] * sg > 0) & (Q[:, 1] < 0.05)]
            z0, z1 = Q[:, 2].min() - 0.012, Q[:, 2].max() + 0.016
            Ln = z1 - z0
            tw = (te[0] - ak[0]) / max(te[2] - ak[2], 1e-4) * 0.8
            hw = (Q[:, 0].max() - Q[:, 0].min()) / 2 * 0.82
            for part in ('shoe', 'sole'):
                b = bmesh.new()
                dl = b.verts.layers.deform.new('d')
                rings = []
                NZ = 20
                NK = 18
                for i in range(NZ + 1):
                    t = i / NZ
                    cap = math.sqrt(max(0, 1 - abs(2 * t - 1) ** 5))
                    z = z0 + Ln * t
                    w = hw * (0.74 + 0.30 * float(ss(0.35, 0.72, np.array(t))) - 0.10 * float(ss(0.80, 1, np.array(t)))) * max(0.10, cap)
                    ht = (ak[1] + 0.032 if t < 0.38 else (ak[1] + 0.032) * (1 - float(ss(0.38, 0.80, np.array(t)))) + 0.052 * float(ss(0.38, 0.80, np.array(t)))) * (max(0.25, cap) ** 0.8)
                    cx = ak[0] + (z - ak[2]) * tw + sg * 0.004 * math.sin(t * math.pi)
                    ring = []
                    for k in range(NK):
                        a = 2 * math.pi * k / NK
                        ca, sa = math.cos(a), math.sin(a)
                        if part == 'shoe':
                            x = w * math.copysign(abs(ca) ** 0.72, ca) * (1 - 0.32 * max(0, sa) ** 1.5)
                            y = 0.017 + max(0, sa) ** 0.85 * (ht - 0.017) if sa > 0 else 0.012
                        else:
                            x = (w + 0.006) * math.copysign(abs(ca) ** 0.6, ca)
                            y = 0.0135 + math.copysign(abs(sa) ** 0.35, sa) * 0.0135 + 0.010 * float(ss(0.80, 1, np.array(t)))
                        zz = z + (0.0055 * (2 * t - 1) if part == 'sole' else 0)
                        v = b.verts.new((cx + x, y, zz))
                        tt = float(ss(te[2] - 0.012, te[2] + 0.012, np.array(zz)))
                        v[dl][BI['foot' + S]] = 1 - tt
                        v[dl][BI['toe' + S]] = tt
                        ring.append(v)
                    if rings:
                        for k in range(NK):
                            b.faces.new((rings[-1][k], rings[-1][(k + 1) % NK], ring[(k + 1) % NK], ring[k]))
                    rings.append(ring)
                b.faces.new(rings[0])
                b.faces.new(rings[-1])
                bmesh.ops.recalc_face_normals(b, faces=b.faces[:])
                def col(PP, NN, z0=z0, Ln=Ln, part=part):
                    if part == 'sole':
                        return np.tile(So, (len(PP), 1))
                    c_ = np.tile(U, (len(PP), 1))
                    t_ = (PP[:, 2] - z0) / Ln
                    c_[t_ < 0.14] = A
                    c_[t_ > 0.82] = U * 0.88
                    return c_
                s.out(part + S, b, col)
            for q_i in range(4):
                t = 0.46 + q_i * 0.075
                z = z0 + Ln * t
                h = (ak[1] + 0.032) * (1 - float(ss(0.38, 0.80, np.array(t)))) + 0.052 * float(ss(0.38, 0.80, np.array(t)))
                cx = ak[0] + (z - ak[2]) * tw
                s.tube('lace', [(cx - 0.019, h - 0.006, z), (cx - 0.008, h + 0.0015, z + 0.002), (cx + 0.008, h + 0.0015, z + 0.002), (cx + 0.019, h - 0.006, z)], 0.0032, 'foot' + S, srgb(lace), seg=5)

    def watch(s):
        w_p = s.J['handL'] * 0.72 + s.J['larmL'] * 0.28
        band_c = srgb('171a22')
        s.tube('watchband', [w_p + V((math.cos(a) * 0.029, math.sin(a) * 0.032, math.sin(a) * 0.006)) for a in np.linspace(0, 2 * math.pi, 18, endpoint=False)], 0.007, 'larmL', band_c, flat=0.55, closed=True, seg=6)
        s.box('watchcase', (w_p[0] + 0.024, w_p[1] + 0.018, w_p[2] + 0.010), (0.014, 0.036, 0.032), 'larmL', srgb('232a3a'), bev=0.005, seg=2)
        s.box('watchface', (w_p[0] + 0.031, w_p[1] + 0.018, w_p[2] + 0.010), (0.004, 0.028, 0.024), 'larmL', srgb('58c4e8'), bev=0.002, seg=1)

    def ao(s, n=42, dist=0.38):
        allP = []
        allF = []
        o = 0
        skip = ('eye', 'lens', 'glass', 'print', 'teeth', 'mouthin', 'lash', 'watchface', 'beard')
        for m in s.meshes:
            if m['name'].startswith(skip):
                continue
            allP += [V(p) for p in m['P']]
            allF += [[int(i) + o for i in f] for f in m['F']]
            o += len(m['P'])
        bv = BVHTree.FromPolygons(allP, allF)
        dirs = []
        ga = math.pi * (3 - 5 ** 0.5)
        for i in range(n):
            z = 1 - (i + 0.5) / n
            q = math.sqrt(max(0, 1 - z * z))
            dirs.append((q * math.cos(i * ga), q * math.sin(i * ga), z))
        for m in s.meshes:
            if 'AO' in m:
                m['A'] = m['AO']
                continue
            A = np.ones(len(m['P']))
            if not m['name'].startswith(skip):
                for i, (p, nr) in enumerate(zip(m['P'], m['N'])):
                    nr = V(nr)
                    if nr.length < 0.5:
                        continue
                    t = nr.orthogonal().normalized()
                    b2 = nr.cross(t)
                    p0 = V(p) + nr * 0.0025
                    hit = 0
                    tot = 0
                    for x, y, z in dirs:
                        h = bv.ray_cast(p0, t * x + b2 * y + nr * z, dist)
                        tot += z
                        if h[0] is not None:
                            hit += z * (1 - 0.55 * h[3] / dist)
                    A[i] = max(0.32, 1 - hit / max(tot, 1e-5))
            m['A'] = A

    def save(s, path, meta=None):
        head = dict(bones=[[b, p and BI[p], [round(float(x), 5) for x in s.J[b]]] for b, p in BONES], height=float(s.H), meshes=[], **(meta or {}))
        buf = bytearray()
        def put(a):
            while len(buf) % 4:
                buf.append(0)
            o = len(buf)
            buf.extend(a.tobytes())
            return [o, int(a.size)]
        for m in s.meshes:
            P = m['P']
            lo, hi = P.min(0), P.max(0)
            q = np.round((P - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype('<u2')
            idx = np.argsort(-m['W'], 1)[:, :4]
            w = np.take_along_axis(m['W'], idx, 1)
            w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
            wq = np.round(w * 255).astype(int)
            wq[:, 0] += 255 - wq.sum(1)
            C = np.concatenate([m['C'], m['A'][:, None]], 1)
            # Encode baked smooth normals so hair ribbon sheen & sculpted faces stay silky in Three.js!
            nq = np.round(np.clip(m['N'], -1.0, 1.0) * 127).astype('i1')
            d = dict(
                name=m['name'], n=len(P), lo=lo.round(5).tolist(), hi=hi.round(5).tolist(),
                p=put(q),
                nr=put(nq),
                i=put(m['F'].astype('<u2').ravel()) if len(P) < 65536 else put(m['F'].astype('<u4').ravel()),
                c=put(np.round(C * 255).astype('u1')),
                si=put(idx.astype('u1')), sw=put(wq.astype('u1')), m={}
            )
            if 'UV' in m:
                uvq = np.round(np.clip(m['UV'], 0.0, 1.0) * 65535).astype('<u2')
                d['uv'] = put(uvq)
            for k, dv in m['M'].items():
                nz = np.nonzero(np.abs(dv).max(1) > 4e-5)[0]
                if len(nz) == 0:
                    continue
                mx = float(np.abs(dv[nz]).max()) or 1.0
                d['m'][k] = dict(s=round(mx, 6), i=put(nz.astype('<u2')), d=put(np.round(dv[nz] / mx * 32767).astype('<i2')))
            for k in ('centre', 'radius'):
                if k in m:
                    d[k] = m[k]
            head['meshes'].append(d)
        h = json.dumps(head, separators=(',', ':')).encode()
        h += b' ' * ((4 - len(h) % 4) % 4)
        with open(path, 'wb') as fh:
            fh.write(struct.pack('<I', len(h)) + h + bytes(buf))
        print(path, os.path.getsize(path) // 1024, 'KB', {m['name']: len(m['P']) for m in s.meshes})
