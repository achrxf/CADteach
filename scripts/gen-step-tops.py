# Top-view line drawings of the STEP practice parts (for the part cards), from the meshes in parts/user/.
# Keeps the sharp edges that bound a face you can see from above. Output: scripts/step-tops.js
import json, base64, struct, math, re, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(root, 'js/data/step-parts.js')).read()
parts = [json.loads(l.strip().rstrip(',')) for l in src.splitlines() if l.strip().startswith('{"id"')]
out = {}


def rdp(pts, eps):
    if len(pts) < 3: return pts
    if pts[0] == pts[-1]:  # closed loop: split at the point farthest from the start
        k = max(range(len(pts)), key=lambda i: math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]))
        if k == 0: return pts
        return rdp(pts[:k + 1], eps)[:-1] + rdp(pts[k:], eps)
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    L = math.hypot(x2 - x1, y2 - y1) or 1e-9
    dmax, k = 0, 0
    for i in range(1, len(pts) - 1):
        dd = abs((x2 - x1) * (y1 - pts[i][1]) - (x1 - pts[i][0]) * (y2 - y1)) / L
        if dd > dmax: dmax, k = dd, i
    if dmax <= eps: return [pts[0], pts[-1]]
    return rdp(pts[:k + 1], eps)[:-1] + rdp(pts[k:], eps)
for p in parts:
    raw = base64.b64decode(open(os.path.join(root, f"parts/user/{p['id']}.mesh.txt")).read().strip())
    nv, nt = p['nv'], p['nt']
    pos = struct.unpack_from(f'<{nv*3}f', raw, 0)
    idx = struct.unpack_from(f'<{nt*3}' + ('I' if p['idx32'] else 'H'), raw, nv*12)
    # weld vertices
    key = {}; vid = []
    for i in range(nv):
        k = (round(pos[3*i], 3), round(pos[3*i+1], 3), round(pos[3*i+2], 3))
        vid.append(key.setdefault(k, len(key)))
    P = [None]*len(key)
    for k, v in key.items(): P[v] = k
    norms = []; edges = {}
    for t in range(nt):
        a, b, c = (vid[idx[3*t+j]] for j in range(3))
        A, B, C = P[a], P[b], P[c]
        u = [B[i]-A[i] for i in range(3)]; w = [C[i]-A[i] for i in range(3)]
        n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]]
        l = math.sqrt(sum(x*x for x in n)) or 1; n = [x/l for x in n]
        norms.append(n)
        for e in ((a, b), (b, c), (c, a)):
            edges.setdefault(tuple(sorted(e)), []).append(t)
    segs = []
    for (a, b), ts in edges.items():
        if len(ts) == 1: ok = abs(norms[ts[0]][2]) > 0.3
        else:
            n1, n2 = norms[ts[0]], norms[ts[1]]
            d = sum(n1[i]*n2[i] for i in range(3))
            up = max(abs(n1[2]), abs(n2[2]))
            ok = (d < math.cos(math.radians(25)) and up > 0.3) or (up > 0.1 and min(abs(n1[2]), abs(n2[2])) < 0.02 and d < 0.995)
        if ok:
            A, B = P[a], P[b]
            if abs(A[0]-B[0]) + abs(A[1]-B[1]) > 0.05: segs.append((A[0], A[1], B[0], B[1]))
    tol = max(max(P_[0] for P_ in P) - min(P_[0] for P_ in P), max(P_[1] for P_ in P) - min(P_[1] for P_ in P)) / 900
    # chain segments into polylines
    r = lambda x, y: (round(x, 2), round(y, 2))
    seen = set(); uniq = []
    for q in segs:
        k = tuple(sorted([r(q[0], q[1]), r(q[2], q[3])]))
        if k in seen or k[0] == k[1]: continue
        seen.add(k); uniq.append(q)
    segs = uniq
    adj = {}
    for s in segs:
        adj.setdefault(r(s[0], s[1]), []).append(r(s[2], s[3])); adj.setdefault(r(s[2], s[3]), []).append(r(s[0], s[1]))
    used = set(); d = []
    for s in segs:
        a, b = r(s[0], s[1]), r(s[2], s[3])
        if (a, b) in used: continue
        line = [a, b]; used.add((a, b)); used.add((b, a))
        while True:
            nx = [q for q in adj[line[-1]] if (line[-1], q) not in used]
            if len(nx) != 1 and len(adj[line[-1]]) != 2: break
            if not nx: break
            used.add((line[-1], nx[0])); used.add((nx[0], line[-1])); line.append(nx[0])
        line = rdp(line, tol)
        d.append('M' + ' '.join(f'{round(x,1):g} {round(-y,1):g}' for x, y in line))
    xs = [q[0] for q in P]; ys = [q[1] for q in P]
    out[p['id']] = {'vb': [round(min(xs), 1), round(-max(ys), 1), round(max(xs)-min(xs), 1), round(max(ys)-min(ys), 1)], 'd': ''.join(d)}
    # 3D parts: height contours (like a map), so a drafted or curved shape shows in the top view
    if p.get('product') in ('mill-3d', 'multiaxis'):
        zs = [q[2] for q in P]; z0, z1 = min(zs), max(zs); n = 9
        cs = []
        for k in range(1, n + 1):
            z = z1 - (z1 - z0) * k / (n + 1) + 0.037
            lev = {}
            for t in range(nt):
                tri = [vid[idx[3*t+j]] for j in range(3)]
                pts = []
                for a, b in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
                    a, b = min(a, b), max(a, b); A, B = P[a], P[b]
                    if (A[2] - z) * (B[2] - z) < 0:
                        u = (z - A[2]) / (B[2] - A[2]); pts.append(r(A[0] + u * (B[0] - A[0]), A[1] + u * (B[1] - A[1])))
                if len(pts) == 2 and pts[0] != pts[1]:
                    lev.setdefault(pts[0], []).append(pts[1]); lev.setdefault(pts[1], []).append(pts[0])
            done = set()
            for a0 in list(lev):
                for b0 in lev[a0]:
                    if (a0, b0) in done: continue
                    line = [a0, b0]; done.add((a0, b0)); done.add((b0, a0))
                    while True:
                        nx = [q for q in lev.get(line[-1], []) if (line[-1], q) not in done]
                        if not nx: break
                        done.add((line[-1], nx[0])); done.add((nx[0], line[-1])); line.append(nx[0])
                    if len(line) > 2:
                        line = rdp(line, tol)
                        cs.append('M' + ' '.join(f'{round(x,1):g} {round(-y,1):g}' for x, y in line))
        out[p['id']]['c'] = ''.join(cs)
    print(p['id'], len(segs), 'segs', len(out[p['id']]['d'])//1024, 'kB')
open(os.path.join(root, 'scripts/step-tops.js'), 'w').write('// Top-view drawings of the STEP practice parts. Generated by scripts/gen-step-tops.py: do not edit.\nexport const stepTops = ' + json.dumps(out, separators=(',', ':')) + ';\n')
