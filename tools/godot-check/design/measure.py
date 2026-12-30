# Judges survey.gd's moves-*.json in numbers.   python measure.py <folder>
#  walk/run: how much of the way a planted foot slides (0 stays put, 100 % glides along with the body)
#  blow: when after the damage the weapon's far end is furthest forward, how fast it is then, and which way it goes
#  skills, hit: how far a hand moves, measured from the body, against standing still
import sys, json, glob, numpy as np
L = {}
for f in sorted(glob.glob(sys.argv[1]+'/moves-*.json')): L.update(json.load(open(f)))
col = lambda fr, k: np.array([q[k] for q in fr if k in q], 'f')
who = []
for k in L:
    if k.split('/')[0] not in who: who.append(k.split('/')[0])
for w in who:
    print('==', w)
    for k, v in L.items():
        a, m = k.split('/')
        if a != w or m in ('stand', 'death'): continue
        fr = [q for q in v['frames'] if 'at' in q]; d = np.array([np.cos(v['way']), np.sin(v['way'])]); body = col(fr, 'at')
        if m in ('walk', 'run'):
            sp = np.linalg.norm(np.diff(body[:, [0, 2]], axis=0), axis=1).mean()*60; s = []
            for toe in ('lfoot', 'rfoot'):
                p = col(fr, toe)
                if len(p) < 9: continue
                low = p[:, 1] < p[:, 1].min()+.02; vel = np.diff(p[:, [0, 2]], axis=0)@d*60; s += list(vel[low[1:] & low[:-1]])
            print(f"  {m:5} {sp:.2f} m/s, clip {fr[-1]['clip']}, planted foot goes {100*np.mean(s)/sp:+.0f} % of that (least {100*np.min(s)/sp:+.0f}, most {100*np.max(s)/sp:+.0f})" if s else f'  {m} no feet'); continue
        out = []
        for hand in ('hand', 'off'):
            h = col(fr, hand)
            if not len(h): continue
            rel = h-body; out.append(f"{hand} moves {np.linalg.norm(rel-rel[0], axis=1).max()*100:.0f} cm")
        if m in ('blow', 'heavy', 'bash', 'finish', 'cleave'):
            for hand in ('hand_tip', 'off_tip'):
                t = col(fr, hand)
                if len(t) < 5: continue
                rel = t-body; on = rel[:, [0, 2]]@d; i = int(on.argmax()); V = np.diff(rel, axis=0)*60; sp = np.linalg.norm(V, axis=1); j = int(sp.argmax())
                fwd = V[j][[0, 2]]@d/sp[j]; side = V[j][[0, 2]]@np.array([-d[1], d[0]])/sp[j]; up = V[j][1]/sp[j]
                out.append(f"{hand}: furthest forward {on[i]*100:.0f} cm at {fr[i]['t']:.2f} s; fastest {sp[j]:.1f} m/s at {fr[j]['t']:.2f} s going fwd {fwd:+.1f} side {side:+.1f} up {up:+.1f}")
        print(f"  {m:11} {'/'.join(dict.fromkeys(str(q['clip']) for q in fr))}: " + '; '.join(out))
