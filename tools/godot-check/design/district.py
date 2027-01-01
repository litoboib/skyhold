# Checks a district somebody designed for the road (docs/handoffs/ROAD_DESIGN_HANDOFF.md, section 6) before it is built:
# the sketch against its closed rectangles, that every square, monster and find can be reached, the lengths and widths of
# its stretches, how far its bands stand apart, and which band would notice a party on a stretch that is not its own.
# It reads the design's json and nothing else (a downloaded design is data: none of its own scripts is run).
#   python -I tools/godot-check/design/district.py <the design's json>
import json, sys, math, itertools
from collections import deque
j = json.load(open(sys.argv[1]))
W, H = 20, 30
def sq(k): return (ord(k[0]) - 65, int(k[1:]) - 1)          # column, row (0-based)
def mid(k): c, r = sq(k); return (c * 100 + 50, r * 100 + 50)
def name(c, r): return chr(65 + c) + str(r + 1)
closed = set()
for b in j['blocks']:
    (c0, r0), (c1, r1) = sq(b['nw']), sq(b['se'])
    assert c0 <= c1 and r0 <= r1, b
    for c in range(c0, c1 + 1):
        for r in range(r0, r1 + 1): closed.add((c, r))
out = []
def say(ok, s): out.append(('ok   ' if ok else 'WRONG') + ' ' + s)
# a. the sketch against the rectangles
bad = [name(c, r) for r in range(H) for c in range(W) if (j['sketch'][r][c] == '#') != ((c, r) in closed)]
say(not bad, f"sketch agrees with the closed rectangles ({len(closed)} closed, {W*H-len(closed)} open)" + (': ' + ' '.join(bad) if bad else ''))
kinds = {'fence','ruined','cart','bushes','trees','rocks','crates','tent','campfire','thicket','sack','baskets'}
say(all(b['kind'] in kinds for b in j['blocks']), 'every block kind is one the road table knows: ' + ' '.join(sorted({b['kind'] for b in j['blocks']})))
# overlaps between rectangles
# b. reach
def reach(start, shut=()):
    s = sq(start); seen = {s}; q = deque([s])
    while q:
        c, r = q.popleft()
        for dc, dr in ((1,0),(-1,0),(0,1),(0,-1)):
            n = (c+dc, r+dr)
            if 0 <= n[0] < W and 0 <= n[1] < H and n not in closed and n not in shut and n not in seen:
                seen.add(n); q.append(n)
    return seen
E, X = j['entry']['square'], j['exit']['square']
R = reach(E)
say(sq(X) in R, f'the way out {X} is reached from {E}')
say(len(R) == W*H - len(closed), f'all open squares are reached ({len(R)})')
mons = [(b['id'], m) for b in j['bands'] for m in b['members']]
say(all(sq(m['square']) in R for _, m in mons), f'{len(mons)} monsters all stand on open, reachable squares')
say(all(sq(f['square']) in R for f in j['finds']), f"{len(j['finds'])} finds all lie on open, reachable squares")
two = [k for k, n in __import__('collections').Counter([m['square'] for _, m in mons] + [f['square'] for f in j['finds']]).items() if n > 1]
say(not two, 'no square holds two things' + (': ' + ' '.join(two) if two else ''))
gk = {'goblin','goblin archer','goblin shaman','kobold','hobgoblin'}
say(all(m['kind'] in gk for _, m in mons), 'only goblin kinds the road has today: ' + ', '.join(f"{n} {k}" for k, n in sorted(__import__('collections').Counter(m['kind'] for _, m in mons).items())))
say(max(len(b['members']) for b in j['bands']) <= 6, 'largest band: %d' % max(len(b['members']) for b in j['bands']))
# c. stretches: lengths and the corridor
def seglen(p): return sum(math.dist(mid(a), mid(b)) for a, b in zip(p, p[1:]))
def dseg(p, a, b):
    ax, ay = a; bx, by = b; px, py = p
    dx, dy = bx-ax, by-ay; L = dx*dx+dy*dy
    t = 0 if L == 0 else max(0, min(1, ((px-ax)*dx+(py-ay)*dy)/L))
    return math.hypot(px-(ax+t*dx), py-(ay+t*dy))
def drect(c, r, a, b):   # least distance from the segment to the closed square
    best = 1e9
    x0, y0, x1, y1 = c*100, r*100, c*100+100, r*100+100
    n = max(2, int(math.dist(a, b) // 2))
    for i in range(n + 1):
        px = a[0] + (b[0]-a[0])*i/n; py = a[1] + (b[1]-a[1])*i/n
        dx = max(x0-px, 0, px-x1); dy = max(y0-py, 0, py-y1)
        best = min(best, math.hypot(dx, dy))
    return best
for s in j['stretches']:
    p = s['points']; L = round(seglen(p)); w = s['width_steps']
    say(L == s['length_steps'], f"stretch {s['id']} {s['label']}: {L} steps" + ('' if L == s['length_steps'] else f" (the file says {s['length_steps']})"))
    least = min((drect(c, r, mid(a), mid(b)), name(c, r)) for (c, r) in closed for a, b in zip(p, p[1:]))
    say(least[0] >= w/2 - 0.5, f"   its {w}-step width clears closed ground (nearest {least[1]} at {least[0]:.0f} from the middle, needs {w//2})")
# d. bands apart
def gap(A, B): return min((math.dist(mid(a['square']), mid(b['square'])), a['square'], b['square']) for a in A for b in B)
g = min((gap(a['members'], b['members']) + (a['id'], b['id']) for a, b in itertools.combinations(j['bands'], 2)))
say(g[0] > 195, f'nearest two of different bands: {g[1]} (band {g[3]}) and {g[2]} (band {g[4]}), {g[0]:.0f} steps (a goblin notices at 130, one on its guard at 195)')
for b in j['bands']:
    far = max(math.dist(mid(x['square']), mid(y['square'])) for x in b['members'] for y in b['members'])
    out.append(f"      band {b['id']} on {b['stretch']}: " + ', '.join(f"{m['kind']} {m['square']}" + ('' if m['state'] == 'awake' else ' (' + m['state'] + ')') + (f" [{m['name_candidate']}]" if m.get('name_candidate') else '') for m in b['members']) + f'; spread {far:.0f}')
n = min((math.dist(mid(E), mid(m['square'])), m['square']) for _, m in mons)
say(n[0] > 250, f'nearest monster to the way in: {n[1]}, {n[0]:.0f} steps (champions see 250)')
# e. a band against the stretches that are not its own: would walking the other way wake it?
def sight(a, b):   # clear line between two points (no closed square on it)
    n = int(math.dist(a, b) // 5) + 1
    return all((int((a[0]+(b[0]-a[0])*i/n)//100), int((a[1]+(b[1]-a[1])*i/n)//100)) not in closed for i in range(n+1))
for b in j['bands']:
    for s in j['stretches']:
        if s['id'] == b['stretch']: continue
        best = None
        for m in b['members']:
            for a, c in zip(s['points'], s['points'][1:]):
                A, C = mid(a), mid(c); k = max(2, int(math.dist(A, C)//10))
                for i in range(k+1):
                    P = (A[0]+(C[0]-A[0])*i/k, A[1]+(C[1]-A[1])*i/k)
                    d = math.dist(P, mid(m['square']))
                    if d < 195 and sight(P, mid(m['square'])) and (best is None or d < best[0]): best = (d, m['square'], name(int(P[0]//100), int(P[1]//100)))
        if best: out.append(f"note  band {b['id']} ({best[1]}) is {best[0]:.0f} steps, in clear sight, from the middle of stretch {s['id']} at {best[2]}")
print(j['name']); print('\n'.join(out))
sys.exit(1 if any(o.startswith('WRONG') for o in out) else 0)
