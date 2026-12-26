"""Builds kid (schoolboy), grad (early 20s college graduate), dev (blue swirl hoodie home look),
and work (charcoal quilted puffer + crossbody sling bag + smartwatch for ATM office & 2050 hub)."""
import sys, os, time
# Allow importing char.py next to boys.py under Blender's embedded Python
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from char import *

def fold(P, k=1.0):
    return 0.0032 * k * (math.sin(P[1] * 46 + P[0] * 31 + math.sin(P[2] * 38) * 1.5) * 0.6 + math.sin(P[0] * 68 - P[1] * 24 + P[2] * 30) * 0.4)

def quilt_fold(P):
    """Crisp horizontal puffer jacket quilt baffles."""
    baffle = abs(math.sin(P[1] * 26.0)) ** 0.55
    return 0.0095 * baffle - 0.0025

def arm_cut(s, S, t):
    a, b = s.J['larm' + S], s.J['hand' + S]
    u = s.J['uarm' + S]
    p, n = (u + (a - u) * t, (a - u)) if t <= 1 else (a + (b - a) * (t - 1), (b - a))
    n = n / np.linalg.norm(n)
    sg = 1 if S == 'L' else -1
    lim = abs(s.J['uarm' + S][0]) * 0.98
    return (p, n, lambda c, sg=sg, lim=lim: c.x * sg > lim)

def crotch(s):
    ids = sorted({i for f in groups['helper-tights'] for i in f})
    P = s.P[ids]
    k = (abs(P[:, 0]) < 0.012) & (P[:, 1] < s.J['hips'][1])
    return P[k, 1].min()

def shirt(s, sleeve, hem, off, colour, name='shirt', loose=0.0, neckup=0.0, puff=0.0, push_fn=None, subdiv=False):
    J = s.J
    hy = crotch(s) + hem
    ny = J['neck'][1] + 0.012 + neckup
    keep = lambda P, W: (P[:, 1] > hy - 0.06)
    cuts = [
        ((0, hy, 0), (0, -1, 0), lambda c: abs(c.x) < abs(J['uarmL'][0]) * 1.25),
        ((0, ny, J['neck'][2]), (0, 0.92, 0.38), lambda c: abs(c.x) < abs(J['uarmL'][0]) * 0.72),
    ] + [arm_cut(s, S, sleeve) for S in 'LR']
    top = J['chest'][1]
    def o(c):
        w = np.clip((top - c.y) / max(top - hy, 1e-4), 0, 1) if abs(c.x) < abs(J['uarmL'][0]) * 1.15 else 0.35 + puff * np.clip((abs(c.x) - abs(J['uarmL'][0])) / 0.1, 0, 1)
        return off + loose * w
    pf = push_fn if push_fn else (lambda c: fold(c, 1.15))
    return s.cloth(name, groups['helper-tights'], keep, cuts, o, 6, colour, push=pf, subdiv=subdiv)

def trousers(s, leg, off, loose, colour, name='pants', waist=0.075, subdiv=False):
    J = s.J
    wy = J['hips'][1] + waist
    keep = lambda P, W: (P[:, 1] < wy + 0.05) & (W[:, [BI['uarmL'], BI['uarmR'], BI['larmL'], BI['larmR'], BI['handL'], BI['handR']]].sum(1) < 0.05) & (np.abs(P[:, 0]) < abs(J['uarmL'][0]) * 1.3)
    ky, ay = J['llegL'][1], J['footL'][1]
    hy = (ky + (J['ulegL'][1] - ky) * (1 - leg)) if leg <= 1 else ky - (ky - ay) * (leg - 1)
    top = J['ulegL'][1]
    o = lambda c: off + loose * float(np.clip((top - c.y) / (top - hy + 1e-6), 0, 1))
    return s.cloth(name, groups['helper-tights'], keep, [((0, wy, 0), (0, 1, 0), lambda c: 1), ((0, hy, 0), (0, -1, 0), lambda c: 1)], o, 5, colour, push=lambda c: fold(c, 0.9), subdiv=subdiv)

def cover(s, sleeve, leg, shoe=True):
    J = s.J
    def f(P, W):
        h = W[:, [BI[b] for b in ('hips', 'spine1', 'spine2')]].sum(1) + W[:, BI['chest']] * (P[:, 1] < J['neck'][1] - 0.02)
        for S in 'LR':
            t = np.clip(((P - J['uarm' + S]) @ (J['larm' + S] - J['uarm' + S])) / ((J['larm' + S] - J['uarm' + S]) @ (J['larm' + S] - J['uarm' + S])), -1, 1)
            if sleeve <= 1:
                h += (W[:, BI['uarm' + S]] + W[:, BI['clav' + S]]) * (t < sleeve - 0.12) * (P[:, 1] < J['neck'][1])
            else:
                u = ((P - J['larm' + S]) @ (J['hand' + S] - J['larm' + S])) / ((J['hand' + S] - J['larm' + S]) @ (J['hand' + S] - J['larm' + S]))
                h += (W[:, BI['uarm' + S]] + W[:, BI['clav' + S]]) * (P[:, 1] < J['neck'][1]) + W[:, BI['larm' + S]] * (u < sleeve - 1 - 0.1)
            ky, ay, ty = J['lleg' + S][1], J['foot' + S][1], J['uleg' + S][1]
            hy = (ky + (ty - ky) * (1 - leg)) if leg <= 1 else ky - (ky - ay) * (leg - 1)
            h += (W[:, BI['uleg' + S]] + W[:, BI['lleg' + S]]) * (P[:, 1] > hy + 0.03)
            if shoe:
                h += (W[:, BI['foot' + S]] + W[:, BI['toe' + S]])
        return np.clip(h, 0, 1)
    return f

def shirt_collar(s, colour='f1ede4'):
    J = s.J
    pts = []
    for a in np.linspace(0, 2 * math.pi, 32, endpoint=False):
        bk = (1 - math.cos(a)) / 2
        d = V((math.sin(a), 0, math.cos(a)))
        y = J['neck'][1] + 0.016 - 0.018 * (1 - bk) + 0.010 * bk
        pts.append(V((0, y, J['neck'][2])) + d * (0.056 + 0.016 * bk))
    s.tube('collar', pts, 0.011, 'chest', srgb(colour), flat=1.35, closed=True, seg=6)

def bag(s, colour='bc422b'):
    J = s.J
    ch = J['chest']
    y = (J['spine2'][1] + ch[1]) / 2
    P = s.P[sorted({i for f in groups['body'] for i in f})]
    back = P[(abs(P[:, 1] - y) < 0.03) & (abs(P[:, 0]) < 0.05), 2].min()
    k = s.H / 1.25
    C = srgb(colour)
    s.box('bag', (0, y - 0.005, back - 0.066 * k), (0.23 * k, 0.30 * k, 0.115 * k), 'spine2', C, bev=0.036 * k, seg=3)
    s.box('bagpocket', (0, y - 0.065 * k, back - 0.132 * k), (0.17 * k, 0.13 * k, 0.04 * k), 'spine2', C * 0.80, bev=0.016 * k, seg=2)
    s.tube('baghandle', [(-0.04 * k, y + 0.14 * k, back - 0.05 * k), (0, y + 0.18 * k, back - 0.05 * k), (0.04 * k, y + 0.14 * k, back - 0.05 * k)], 0.009 * k, 'spine2', srgb('3a2620'), seg=5)
    ids, PP, F = s.take([f for f in groups['helper-tights'] if W0[f][:, [BI[x + S] for x in ('uarm', 'larm', 'hand', 'f1a', 'f2a', 'f3a', 'f4a', 'f5a') for S in 'LR']].sum(1).max() < 0.6])
    bv = BVHTree.FromPolygons([V(p) for p in PP], F)
    for sg in (1, -1):
        pts = []
        x = sg * abs(J['uarmL'][0]) * 0.62
        zc = J['spine2'][2]
        ys = J['uarmL'][1]
        for a in np.linspace(1.0 * math.pi, 0.12 * math.pi, 14):
            o = V((x, ys - 0.02 * k, zc))
            d = V((0, math.sin(a), math.cos(a)))
            h = bv.ray_cast(o + d * 0.5, -d)
            if h[0]:
                pts.append(h[0] + d * 0.022)
        lo = y - 0.075 * k
        y1 = pts[-1].y
        for q in np.linspace(0.15, 1, 6):
            h = bv.ray_cast(V((x * (1 + 0.18 * q), y1 + (lo - y1) * q, 0.6)), V((0, 0, -1)))
            if h[0]:
                pts.append(h[0] + V((0, 0, 0.022)))
        for a in np.linspace(0.25, 0.92, 7) * math.pi:
            d = V((sg * math.sin(a), 0, math.cos(a)))
            h = bv.ray_cast(V((0, lo - 0.02 * k * a / math.pi, zc)) + d * 0.5, -d)
            if h[0]:
                pts.append(h[0] + d * 0.021)
        for _ in range(3):
            pts = [pts[0]] + [(pts[i - 1] + pts[i] * 2 + pts[i + 1]) / 4 for i in range(1, len(pts) - 1)] + [pts[-1]]
        s.tube('strap', pts, 0.015 * k, 'spine2', srgb('3c2822'), flat=0.35, seg=6)

def crossbody_sling(s, colour='1a1e26'):
    """Iconic black crossbody sling bag from photos 5, 6 & 9."""
    J = s.J
    ids, PP, F = s.take([f for f in groups['helper-tights'] if W0[f][:, [BI[x + S] for x in ('uarm', 'larm', 'hand', 'f1a', 'f2a', 'f3a', 'f4a', 'f5a') for S in 'LR']].sum(1).max() < 0.5])
    bv = BVHTree.FromPolygons([V(p) for p in PP], F)
    front_pts = []
    # Diagonal strap from right shoulder (-x) across chest to left hip/ribs (+x)
    x0 = -abs(J['uarmR'][0]) * 0.52
    y0 = J['uarmR'][1] + 0.065
    x1 = abs(J['uarmL'][0]) * 0.66
    y1 = J['spine1'][1] + 0.03
    for u in np.linspace(0, 1, 14):
        x = x0 + (x1 - x0) * u
        y = y0 + (y1 - y0) * u + 0.018 * math.sin(u * math.pi)
        h = bv.ray_cast(V((x, y, 0.6)), V((0, 0, -1)))
        if h[0]:
            front_pts.append(h[0] + V((0, 0, 0.034)))
    back_pts = []
    for u in np.linspace(0, 1, 14):
        x = x1 + (x0 - x1) * u
        y = y1 + (y0 - y1) * u - 0.015 * math.sin(u * math.pi)
        h = bv.ray_cast(V((x, y, -0.6)), V((0, 0, 1)))
        if h[0]:
            back_pts.append(h[0] + V((0, 0, -0.034)))
    ring = front_pts + back_pts
    for _ in range(2):
        ring = [ring[i - 1] * 0.25 + ring[i] * 0.5 + ring[(i + 1) % len(ring)] * 0.25 for i in range(len(ring))]
    s.tube('slingstrap', ring, 0.016, 'chest', srgb('151820'), flat=0.35, closed=True, seg=6)
    # Contoured pouch resting across center-right chest
    mid = front_pts[len(front_pts) // 2 + 1]
    rot = Matrix.Rotation(math.radians(-24), 3, 'Z') @ Matrix.Rotation(math.radians(-8), 3, 'X')
    s.box('slingbag', (mid.x - 0.015, mid.y + 0.008, mid.z + 0.022), (0.215, 0.105, 0.068), 'chest', srgb(colour), bev=0.026, seg=3, rot=rot)
    s.box('slingzip', (mid.x - 0.012, mid.y + 0.018, mid.z + 0.056), (0.165, 0.008, 0.008), 'chest', srgb('7d8799'), bev=0.002, seg=1, rot=rot)
    # Subtle metallic strap clasp on upper right chest
    top = front_pts[3]
    s.box('slingclip', (top.x, top.y, top.z + 0.008), (0.026, 0.032, 0.012), 'chest', srgb('8f9aab'), bev=0.003, seg=1, rot=rot)

def silver_chain(s):
    """Thin silver chain peeking at collar (matches photos 7 & 8!)."""
    J = s.J
    pts = []
    for a in np.linspace(-1.15, 1.15, 16):
        pts.append((math.sin(a) * 0.058, J['neck'][1] - 0.018 - math.cos(a) * 0.044, J['neck'][2] + 0.042 + math.cos(a) * 0.044))
    s.tube('chain', pts, 0.0026, 'chest', srgb('cfd6e2'), seg=5)

def slides(s, strap, sole, v=False):
    ids, PP, F = s.take(groups['body'])
    bv = BVHTree.FromPolygons([V(p) for p in PP], F)
    for S, sg in (('L', 1), ('R', -1)):
        f = s.J['foot' + S]
        tt = s.J['toe' + S]
        Q = PP[(PP[:, 0] * sg > 0) & (PP[:, 1] < 0.04)]
        z0, z1 = Q[:, 2].min(), Q[:, 2].max()
        c = ((f[0] + tt[0]) / 2 + sg * 0.004, -0.004, (z0 + z1) / 2)
        tw = math.atan2(tt[0] - f[0], tt[2] - f[2]) * 0.8
        wd = (Q[:, 0].max() - Q[:, 0].min()) * 0.92
        s.box('sole' + S, c, (wd, 0.024, z1 - z0 + 0.022), 'foot' + S, srgb(sole), bev=0.011, seg=2, rot=Matrix.Rotation(tw, 3, 'Y'), shape=lambda q: (q[0] * (1 - 0.26 * max(0, -q[2] / (z1 - z0) * 2)), q[1], q[2]))
        def over(z, x0, x1, rad, flat, n=11):
            line = []
            for u in np.linspace(x0, x1, n):
                a = u * math.pi * 0.5
                cx = f[0] + (z(u) - f[2]) * math.tan(tw)
                o = V((cx, 0.022, z(u)))
                d = V((math.sin(a), math.cos(a), 0))
                h = bv.ray_cast(o + d * 0.12, -d)
                if h[0]:
                    line.append(h[0] + d * rad * 0.45)
            for _ in range(2):
                line = [line[0]] + [(line[i - 1] + line[i] * 2 + line[i + 1]) / 4 for i in range(1, len(line) - 1)] + [line[-1]]
            s.tube('strapf', line, rad, 'foot' + S, srgb(strap), flat=flat, seg=6)
        if v:
            over(lambda u: tt[2] + 0.012 - 0.055 * max(0, u), 0, 1.05, 0.0065, 0.6)
            over(lambda u: tt[2] + 0.012 - 0.055 * max(0, -u), -1.05, 0, 0.0065, 0.6)
        else:
            for q_i in range(4):
                over(lambda u, q_i=q_i: tt[2] - 0.050 + q_i * 0.016, -1.08, 1.08, 0.0096, 0.55)

def check_shirt(PP, NN):
    return np.tile(srgb('f2eee4'), (len(PP), 1))

# Parse CLI args after '--' when invoked via Blender
argv = sys.argv
if '--' in argv:
    argv = argv[argv.index('--') + 1:]
else:
    argv = argv[1:]
which = argv or ['kid', 'grad', 'dev', 'work']

OUT = os.path.dirname(os.path.abspath(__file__)) + '/out/'
os.makedirs(OUT, exist_ok=True)

for w in which:
    t = time.time()
    if w == 'kid':
        s = Boy(0.0, 1.28, fade_amount=0.0, stubble_amount=0.0)
        s.skin(cover(s, 0.62, 0.86, False), tone='a67558')
        s.eyes()
        s.lashes()
        s.brows()
        s.mouth_inner()
        s.teeth()
        s.hair(colour='120e0d', seed=3, style='kid')
        shirt(s, 0.66, 0.012, 0.013, check_shirt, loose=0.012, puff=0.018)
        shirt_collar(s, 'f2eee4')
        trousers(s, 0.88, 0.010, 0.019, srgb('2a4468'))
        bag(s, 'bc422b')
        slides(s, '7d2b20', '3a291f', v=True)

    elif w == 'grad':
        s = Boy(0.58, 1.20, fade_amount=0.45, stubble_amount=0.38)
        s.skin(cover(s, 1.90, 1.95), tone='a07053')
        s.eyes()
        s.lashes()
        s.brows()
        s.mouth_inner()
        s.teeth()
        s.hair(colour='120e0d', seed=5, style='grad')
        s.beard(colour='15100e', thickness=0.22)
        s.glasses(colour='cfb178')
        trousers(s, 1.96, 0.008, 0.006, srgb('20242d'))
        s.shoes('1c1d22', '121316', '18191e', '2b2c32')
        shirt(s, 0.50, 0.05, 0.006, srgb('f4f1ea'), neckup=0.02)
        shirt_collar(s, 'f4f1ea')
        J = s.J
        gc = srgb('192038')
        hy = J['llegL'][1] * 0.62
        shirt(s, 1.86, 0.05, 0.020, gc, name='gowntop', loose=0.020, puff=0.035)
        b = bmesh.new()
        dl = b.verts.layers.deform.new('d')
        wy = J['chest'][1] - 0.055
        ids, PP, F = s.take([f for f in groups['helper-tights'] if W0[f][:, [BI[x + S] for x in ('uarm', 'larm', 'hand', 'f1a', 'f2a', 'f3a', 'f4a', 'f5a') for S in 'LR']].sum(1).max() < 0.5])
        bv = BVHTree.FromPolygons([V(p) for p in PP], F)
        R_n = 20
        K_n = 56
        rings = []
        TQ = np.array(PP)
        TW = W0[ids][:, [BI[x + S] for x in ('clav', 'uarm') for S in 'LR']].sum(1)
        def ext(y):
            q = TQ[(abs(TQ[:, 1] - y) < 0.03) & (TW < 0.25)]
            return np.abs(q[:, 0]).max(), q[:, 2].max() - J['hips'][2], J['hips'][2] - q[:, 2].min()
        for i in range(R_n + 1):
            t_ = i / R_n
            y = wy + (hy - wy) * t_
            ring = []
            for k_i in range(K_n):
                a = k_i / K_n * 2 * math.pi
                d = V((math.sin(a), 0, math.cos(a)))
                yy = max(y, J['hips'][1] - 0.06)
                ex = ext(yy)
                rz = ex[1] if d.z > 0 else ex[2]
                base_r = 1 / math.sqrt((d.x / ex[0]) ** 2 + (d.z / rz) ** 2)
                rad = base_r + 0.040 + 0.075 * t_ ** 1.1 + 0.014 * t_ * math.sin(a * 11 + math.sin(a * 3) * 1.2)
                v = b.verts.new(V((0, y, J['hips'][2])) + d * rad)
                lw = float(ss(0.30, 1.0, np.array(t_))) * 0.62
                l = float(ss(-0.5, 0.5, np.array(d.x)))
                v[dl][BI['ulegL']] = lw * l * 0.6
                v[dl][BI['llegL']] = lw * l * 0.4 * t_
                v[dl][BI['ulegR']] = lw * (1 - l) * 0.6
                v[dl][BI['llegR']] = lw * (1 - l) * 0.4 * t_
                tot = sum(v[dl].values())
                v[dl][BI['hips']] = (1 - tot) * min(1, t_ * 4)
                v[dl][BI['spine2']] = (1 - tot) * (1 - min(1, t_ * 4))
                ring.append(v)
            rings.append(ring)
        for i in range(R_n):
            for k_i in range(K_n):
                b.faces.new((rings[i][k_i], rings[i + 1][k_i], rings[i + 1][(k_i + 1) % K_n], rings[i][(k_i + 1) % K_n]))
        b.normal_update()
        s.out('gown', b, gc)
        for off, cc, rr in ((0, 'dca83b', 0.013), (0.020, 'b8432f', 0.010)):
            line = []
            for u in np.linspace(-1, 1, 35):
                au = abs(u)
                if au < 0.5:
                    a = math.pi - au / 0.5 * math.pi * 0.62
                    d = V((math.sin(a) * (1 if u >= 0 else -1), 0, math.cos(a)))
                    o = V((0, J['neck'][1] - 0.012 - off, J['neck'][2]))
                else:
                    q = (au - 0.5) / 0.5
                    x0 = math.sin(math.pi * 0.38) * 0.085 * (1 - q) * (1 + off * 8)
                    y = J['neck'][1] - 0.012 - off - q * 0.17
                    o = V((x0 * (1 if u >= 0 else -1), y, J['neck'][2]))
                    d = V((0, 0, 1))
                h = bv.ray_cast(o + d * 0.5, -d)
                if h[0]:
                    line.append(h[0] + d * (0.034 if au < 0.5 else 0.044))
            for _ in range(3):
                line = [line[0]] + [(line[i - 1] + line[i] * 2 + line[i + 1]) / 4 for i in range(1, len(line) - 1)] + [line[-1]]
            s.tube('hood', line, rr * 1.15, 'chest', srgb(cc), flat=0.6, seg=6)
        top = s.H
        zc = s.eye['L'][0][2] - 0.075 * s.hscale
        s.box('board', (0, top + 0.036, zc), (0.248, 0.012, 0.248), 'head', gc * 1.15, bev=0.004, seg=2, rot=Matrix.Rotation(math.radians(45), 3, 'Y'))
        bb = bmesh.new()
        bb.verts.layers.deform.new('d')
        bmesh.ops.create_cone(bb, cap_ends=False, segments=32, radius1=0.114 * s.hscale, radius2=0.100 * s.hscale, depth=0.088)
        for v in bb.verts:
            v.co = V((v.co.x * 0.90, v.co.z + top - 0.004, v.co.y * 1.07 + zc))
        bmesh.ops.recalc_face_normals(bb, faces=bb.faces[:])
        s.rigid(bb, 'head')
        s.out('boardband', bb, gc)
        s.tube('tassel', [(0, top + 0.046, zc), (0.06, top + 0.047, zc + 0.06), (0.118, top + 0.042, zc + 0.115), (0.124, top + 0.006, zc + 0.121), (0.125, top - 0.058, zc + 0.122)], 0.0035, 'head', srgb('e2b04a'), seg=5)
        s.box('tasselend', (0.125, top - 0.082, zc + 0.122), (0.018, 0.055, 0.018), 'head', srgb('e2b04a'), bev=0.005, seg=2)

    elif w == 'dev':
        # Dusty-blue pullover hoodie + lime swirl + black shorts w/ white side stripes + slides (Konkan palm photo!)
        s = Boy(0.92, 1.18, fade_amount=0.88, stubble_amount=0.34)
        s.skin(cover(s, 1.86, 0.93, False), tone='9d6d51', sock=s.J['llegL'][1] * 0.52)
        s.eyes()
        s.lashes()
        s.brows()
        s.mouth_inner()
        s.teeth()
        s.hair(colour='120e0d', seed=9, style='crop')
        s.beard(colour='130e0d', thickness=0.88)
        s.glasses(colour='cfb178')
        slides(s, '26282c', '3c3d42')
        J = s.J
        trousers(s, 0.96, 0.012, 0.034, srgb('191b22'), subdiv=False)
        ids, PP, F = s.take(groups['helper-tights'])
        bv = BVHTree.FromPolygons([V(p) for p in PP], F)
        ht = J['ulegL'][1]
        hb = J['llegL'][1] + (ht - J['llegL'][1]) * 0.04
        for sg in (1, -1):
            for off in (0, 0.30):
                line = []
                for q in np.linspace(0 if not off else 0.55, 1, 14):
                    y = ht + 0.02 - (ht + 0.02 - hb - 0.012) * q
                    cx = J['ulegL'][0] * sg + (J['llegL'][0] - J['ulegL'][0]) * sg * np.clip((ht - y) / (ht - J['llegL'][1]), 0, 1)
                    cz = J['ulegL'][2] + (J['llegL'][2] - J['ulegL'][2]) * np.clip((ht - y) / (ht - J['llegL'][1]), 0, 1)
                    a = math.pi * (0.5 - (off * max(0, (q - 0.55) / 0.45) + 0.08 * max(0, q - 0.6)))
                    d = V((sg * math.sin(a), 0, math.cos(a)))
                    h = bv.ray_cast(V((cx, y, cz)) + d * 0.4, -d)
                    if h[0]:
                        line.append(h[0] + d * (0.0135 + 0.034 * np.clip((ht - y) / (ht - hb), 0, 1)))
                s.tube('stripe', line, 0.011, 'uleg' + ('L' if sg > 0 else 'R'), srgb('f0efe9'), flat=0.28, seg=6)
        hd = srgb('5c769b')
        shirt(s, 1.88, 0.018, 0.017, hd, name='hoodie', loose=0.015, neckup=0.012, puff=0.014, subdiv=False)
        for q_i, (rr, ex) in enumerate(((0.026, 0.030), (0.022, 0.010))):
            line = []
            for a in np.linspace(0, 2 * math.pi, 32, endpoint=False):
                d = V((math.sin(a), 0, math.cos(a)))
                bk = (1 - math.cos(a)) / 2
                y = J['neck'][1] + 0.016 - 0.050 * (1 - bk) + q_i * 0.015
                o = V((0, y, J['neck'][2]))
                r0 = 0.062 + 0.030 * bk + ex * 0.7 + abs(math.sin(a)) * 0.012
                line.append(o + d * r0 + V((0, 0.012 * bk, 0)))
            s.tube('hood', line, rr, 'chest', hd * (0.96 - 0.1 * q_i), flat=1.1, closed=True, seg=8)
        m_ = Matrix.Rotation(math.radians(-18), 3, 'X')
        s.box('hoodsack', (0, J['neck'][1] - 0.055, J['neck'][2] - 0.105), (0.20, 0.17, 0.085), 'chest', hd * 0.93, bev=0.04, seg=4, rot=m_)
        for sg in (1, -1):
            z_pts = []
            for t_ in np.linspace(0, 1, 7):
                o = V((sg * (0.030 + 0.004 * t_), J['neck'][1] - 0.036 - 0.115 * t_, J['neck'][2]))
                h = bv.ray_cast(o + V((0, 0, 0.5)), V((0, 0, -1)))
                z_pts.append(h[0] + V((0, 0, 0.029)))
            s.tube('cord', z_pts, 0.0036, 'chest', srgb('9fb2cf'), seg=5)
            s.box('aglet', z_pts[-1], (0.007, 0.014, 0.007), 'chest', srgb('cfd6e0'), bev=0.002, seg=1)
        def patch(name, x0, x1, y0, y1, off, colour, nx=14, ny=10, shape=None):
            b = bmesh.new()
            b.verts.layers.deform.new('d')
            G = []
            for j in range(ny + 1):
                row = []
                for i in range(nx + 1):
                    y = y0 + (y1 - y0) * j / ny
                    k_ = shape(j / ny) if shape else 1.0
                    x = (x0 + (x1 - x0) * i / nx) * k_
                    h = bv.ray_cast(V((x, y, 0.6)), V((0, 0, -1)))
                    edge = min(i, nx - i, j, ny - j) == 0
                    row.append(b.verts.new((x, y, h[0].z + off * (0.62 if edge else 1.0))))
                G.append(row)
            for _ in range(3):
                for j in range(1, ny):
                    for i in range(1, nx):
                        G[j][i].co.z = (G[j - 1][i].co.z + G[j + 1][i].co.z + G[j][i - 1].co.z + G[j][i + 1].co.z) / 4
            for j in range(ny):
                for i in range(nx):
                    b.faces.new((G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]))
            b.normal_update()
            dl = b.verts.layers.deform.active
            for v in b.verts:
                t_ = float(ss(J['spine1'][1], J['chest'][1], np.array(v.co.y)))
                v[dl][BI['spine1']] = 1 - t_
                v[dl][BI['spine2']] = t_
            return s.out(name, b, colour)
        yb = crotch(s) + 0.045
        patch('pocket', -0.115, 0.115, yb, yb + 0.115, 0.052, hd * 0.90, shape=lambda q: 1 - 0.38 * max(0, q - 0.35) / 0.65)
        yp = J['spine2'][1] + 0.105
        m_p = patch('print', -0.062, 0.062, yp - 0.062, yp + 0.062, 0.0445, srgb('ffffff'))
        m_p['centre'] = [0, float(yp), 0]
        m_p['radius'] = 0.062
        s.watch()

    elif w == 'work':
        # Charcoal-black quilted puffer jacket + crossbody sling bag + silver chain + smartwatch + black jeans + dark sneakers (photos 5, 6, 9!)
        s = Boy(0.92, 1.18, fade_amount=0.88, stubble_amount=0.34)
        s.skin(cover(s, 1.90, 1.95), tone='9d6d51')
        s.eyes()
        s.lashes()
        s.brows()
        s.mouth_inner()
        s.teeth()
        s.hair(colour='120e0d', seed=9, style='crop')
        s.beard(colour='130e0d', thickness=0.88)
        s.glasses(colour='cfb178')
        s.shoes('20252f', 'd6dce6', '384254', '151820')
        trousers(s, 1.96, 0.010, 0.010, srgb('202531'), name='jeans')
        # Inner dark tee under open collar + thin silver chain
        shirt(s, 0.45, 0.06, 0.008, srgb('191d26'), name='innertee', neckup=0.005)
        silver_chain(s)
        # Quilted charcoal-slate puffer jacket (bright enough charcoal for crisp cel-bands against dark sets!)
        jacket_c = srgb('262d3d')
        shirt(s, 1.88, 0.032, 0.020, jacket_c, name='puffer', loose=0.005, neckup=0.022, puff=0.018, push_fn=quilt_fold)
        # Puffer stand-up collar ring sitting cleanly below the beard jaw
        J = s.J
        c_pts = []
        for a in np.linspace(0, 2 * math.pi, 28, endpoint=False):
            d = V((math.sin(a), 0, math.cos(a)))
            bk = (1 - math.cos(a)) / 2
            y = J['neck'][1] + 0.008 + 0.014 * bk
            c_pts.append(V((0, y, J['neck'][2])) + d * (0.064 + 0.026 * bk))
        s.tube('puffercollar', c_pts, 0.020, 'chest', jacket_c * 0.92, flat=1.15, closed=True, seg=7)
        # Front vertical metallic zipper track
        ids, PP, F = s.take(groups['helper-tights'])
        bv = BVHTree.FromPolygons([V(p) for p in PP], F)
        zline = []
        for y in np.linspace(crotch(s) + 0.02, J['neck'][1] - 0.01, 14):
            h = bv.ray_cast(V((0, y, 0.6)), V((0, 0, -1)))
            if h[0]:
                zline.append(h[0] + V((0, 0, 0.044)))
        s.tube('zipper', zline, 0.0038, 'spine2', srgb('96a2b5'), seg=4)
        crossbody_sling(s, '1c212c')
        s.watch()

    print('built', w, round(time.time() - t, 1), 's')
    s.ao()
    print('ao', w, round(time.time() - t, 1), 's')
    s.save(OUT + w + '.bin', dict(kind=w))
