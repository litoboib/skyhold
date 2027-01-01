// Dungeons in 3D: how one figure stands and moves each frame (js/delve3dfig.js makes the figures and
// calls d3Pose for each): its animation, its gait and gaze between fights, the glow and chill on it,
// and how a fallen monster darkens and comes to rest.
import { R } from './raid.js';
import { healPose } from './healcast.js';
import { T3S } from './dom.js';
import { fxOffset, fxOn } from './fx.js';
import { hitFlash } from './hitfx.js';
import { chillOf } from './woundmarks.js';
import { trickGlow } from './castmarks.js';
import { carryShield, shieldInHand } from './trickmarks.js';
import { d3BeastMove } from './beast3d.js';
import { ownMove } from './ownmoves.js';
import { swingAct, swingArm, swingArmBack, swingBody, swingClip, swingTime } from './swingpose.js';
import { trollPose } from './trollview.js';
import { d3OnScreen } from './delve3dfig.js';

// The necromancer's dead have a green light in them: friends, not more goblins.
const RISEN = [0.03, 0.17, 0.05];
// A figure off the screen does not move its limbs: the time that goes by is kept, and made up for
// here in one go, before it is seen again or does something else.
function d3Catch(f) {
  if (f.owed) f.mixer.update(f.owed);
  f.owed = 0;
}
// A fallen monster that has come to rest is done with: its bones stay as they are, and nothing
// more is worked out for it (d3Places) or sent to the graphics chip but the drawing itself.
function d3Rest(f) {
  if (f.mixer) d3Catch(f);
  f.g.updateMatrixWorld(true);
  f.g.traverse(x => {
    if (!x.isSkinnedMesh) return;
    x.skeleton.update();
    x.skeleton.update = () => {};
  });
  f.still = f.g.userData.still = true;
}
// How dark a fallen monster is: 0 as in life, 1 at its darkest. (Beasts lie with their pale bellies
// up: a little darker than the rest.)
function d3Dim(f, to) {
  const deep = f.wolf ? 0.75 : 0.55,
    k = (1 - deep * to) / (1 - deep * (f.dim ?? 0));
  f.dim = to;
  f.mats.forEach(m => m.color?.multiplyScalar(k));
}
// In the Mist the fallen may return: they move again.
function d3Rise(f) {
  f.g.traverse(x => {
    if (x.isSkinnedMesh) delete x.skeleton.update;
  });
  f.still = f.g.userData.still = false;
}
// Plays animation k on figure f, blending from the last one.
function d3Play(f, k) {
  if (!f.act || f.cur === k) return;
  d3Catch(f);
  const a = f.act[k];
  a.reset().fadeIn(0.12).play();
  if (f.act[f.cur]) f.act[f.cur].fadeOut(0.12);
  f.cur = k;
}
// Champions walking between fights: how fast their feet go and how they turn. Speeds are in level
// units a second (RAID.speed), turning in radians a second for each radian left to turn.
const GAIT = {
  walk: 48,
  run: 90,
  brisk: 60,
  smooth: 0.12,
  turn: 8,
  gaze: 2.5,
  look: 4.5,
  after: 1.4,
};
// Feet keep step with the ground: the walk when slow, the run when fast, each at the right pace.
function d3Gait(f, moved, gdt) {
  if (gdt > 0) {
    const v = moved / gdt;
    f.speed =
      moved > 0.05 && f.speed ? f.speed + (v - f.speed) * Math.min(1, gdt / GAIT.smooth) : v;
  }
  if (moved <= 0.05) return 'idle';
  const k =
    f.speed < (f.cur === 'walk' ? GAIT.brisk + 8 : GAIT.brisk) && f.act.walk ? 'walk' : 'run';
  f.act[k]?.setEffectiveTimeScale?.(Math.max(0.6, Math.min(1.35, f.speed / GAIT[k])));
  return k;
}
// Where a champion looks once they have stood a while with nothing to do: at the leader, ahead, or
// a little to either side, each in their own time.
function d3Gaze(u, f, gdt) {
  f.stood = u.state === 'idle' && !u.dead && !(f.atkT > 0) ? (f.stood || 0) + gdt : 0;
  if (f.stood < GAIT.after || !R.ex || R.auto) return f.yaw;
  const i = R.units.indexOf(u),
    n = Math.floor(R.t / GAIT.look + i * 0.37),
    pick = (n * 7 + i * 3 + ((n * n) % 5)) % 5,
    L = R.lead,
    ahead = Math.atan2(R.dir.x, R.dir.y);
  if (u !== L && pick < 2) return Math.atan2(L.x - u.x, L.y - u.y);
  return ahead + [0, 0, 0, 0.6, -0.6][pick] * (u === L ? 0.6 : 1);
}
// Whether one that has fallen is as dark as it gets, and the last blow's push and flash (js/fx.js)
// are over.
const d3Settled = (o, f) =>
  f.dim >= 1 && !(R.t - (o.kbAt ?? -9) < 0.5 || R.t - (o.lgAt ?? -9) < 0.5);
// Moves, turns and animates one figure to match unit or monster o.
export function d3Pose(o, f, dt, gdt) {
  f.unsit?.();
  if (f.still) {
    if (o.dead) return;
    d3Rise(f);
  }
  const dx = o.x - f.px,
    dy = o.y - f.py,
    moved = Math.hypot(dx, dy);
  f.px = o.x;
  f.py = o.y;
  const fo = fxOffset(o, false);
  f.g.position.set((o.x + fo.x) * T3S, 0, (o.y + fo.y) * T3S);
  // Facing: the way it moves, else toward what it last struck.
  // (A tank stepping into a swing looks where they strike.)
  if (moved > 0.05 && !o.dead && !(o.step && R.t < o.stand)) f.yaw = Math.atan2(dx, dy);
  else if (o.lgAt != null && R.t - o.lgAt < 0.4)
    f.yaw = Math.atan2(Math.cos(o.lgA), Math.sin(o.lgA));
  carryShield(f, o);
  if (f.mon) trollPose(f, o, gdt);
  const body = f.o || f.wolf,
    calm = !f.mon && ['idle', 'march', 'lead'].includes(o.state),
    yaw = f.mon ? f.yaw : d3Gaze(o, f, gdt);
  let d = yaw - body.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  body.rotation.y += d * Math.min(1, dt * (yaw !== f.yaw ? GAIT.gaze : calm ? GAIT.turn : 14));
  // Struck: a monster turns white for a few frames (the owner, 26 December 2026), one of the party
  // has a short warm flash, not a white-out. A cold blue cast while chilled.
  const k = hitFlash(o),
    w = f.mon ? k * 0.9 : 0,
    c = chillOf(o),
    [gr, gg, gb] = (f.mon && trickGlow(o)) || (o.minion ? RISEN : [0, 0, 0]);
  f.mats.forEach(
    m =>
      m.emissive &&
      !(f.t && f.t.ghost) &&
      m.emissive.setRGB(
        Math.max(w, k * 0.42) + gr,
        Math.max(w, k * 0.16) + c * 0.022 + gg,
        Math.max(w, k * 0.1) + c * 0.06 + gb,
      ),
  );
  // A fallen monster darkens where it lies, so that the living stand out.
  // (In the Mist one may stand again, in its own colours.)
  if (f.dim && !o.dead) d3Dim(f, 0);
  if (f.mon && o.dead && (f.dim ?? 0) < 1)
    d3Dim(f, fxOn() ? Math.min(1, (f.dim ?? 0) + gdt / 1.2) : 1);
  if (f.wolf) {
    const down = d3BeastMove(o, f, moved * T3S, dt, gdt);
    if (down && Math.abs(d) < 0.001 && d3Settled(o, f)) d3Rest(f);
    return;
  }
  if (f.t && f.t.ghost) f.o.position.y = 0.2 + Math.sin(R.t * 2 + o.wob) * 0.06;
  let want;
  // (The crown is not on the figure's head but over it: it goes when its wearer falls.)
  if (f.crown) f.crown.visible = !o.dead;
  if (o.dead) want = 'death';
  else if (o.lgAt != null && o.lgAt !== f.lg) {
    d3Catch(f);
    f.lg = o.lgAt;
    const key = o.c?.eq?.main?.b || o.c?.eq?.main?.k || '';
    f.style =
      key === 'dagger' || key === 'spear'
        ? 'thrust'
        : /axe|hammer|mace|great/.test(key)
          ? 'chop'
          : /staff|wand/.test(key)
            ? 'cast'
            : key.includes('bow')
              ? 'draw'
              : 'slash';
    // (A tank's three swings have a look of their own, whatever the weapon.)
    f.cut = f.mon ? undefined : o.lgK;
    f.atkT = swingTime(f.cut) || (f.style === 'thrust' ? 0.28 : f.style === 'chop' ? 0.6 : 0.45);
    f.swing = f.atkT;
    want = (f.mon ? o.rng : o.beh === 'ranged' || o.beh === 'healer' || o.rw) ? 'shoot' : 'attack';
    if (swingTime(f.cut)) want = swingAct(f);
    if (f.act[want]?.setEffectiveTimeScale) f.act[want].setEffectiveTimeScale(0.45 / f.swing);
    if (f.act[want] && f.cur === want) f.act[want].reset().play();
    // (One who walks on does not stay in it; the step of the swing itself is no walk.)
  } else if (f.cut && f.atkT > 0 && moved > 0.05 && !(R.t < o.stand)) {
    f.atkT = 0;
    want = d3Gait(f, moved, gdt);
  } else if ((f.atkT -= gdt) > 0) want = f.cur;
  else want = !f.mon ? d3Gait(f, moved, gdt) : moved > 0.05 ? 'walk' : 'idle';
  if (f.mon && f.own) want = ownMove(f, o, want, moved, gdt);
  const prayer = !f.mon && o.beh === 'healer' ? healPose(o) : null;
  if (prayer) {
    want = f.act.heal ? 'heal' : 'shoot';
    if (prayer.id !== f.prayer) {
      f.prayer = prayer.id;
      f.act[want]?.reset().play();
    }
    f.atkT = 0;
  } else f.prayer = null;
  d3Play(f, want);
  swingClip(f);
  swingArmBack(f);
  f.owed = (f.owed || 0) + gdt;
  if (!f.mon || d3OnScreen(f, o.boss ? 1.6 : 1)) {
    d3Catch(f);
    shieldInHand(f);
  }
  if (f.mon && o.dead && f.act.death.paused && Math.abs(d) < 0.001 && d3Settled(o, f)) d3Rest(f);
  if (!f.mon && f.swing && f.g) {
    const phase = o.dead || f.atkT <= 0 ? 0 : Math.sin((Math.PI * f.atkT) / f.swing);
    const power =
      phase *
      (f.style === 'thrust'
        ? 0.28
        : f.style === 'chop'
          ? 0.19
          : f.style === 'draw'
            ? -0.09
            : f.style === 'cast'
              ? -0.16
              : 0.06);
    f.g.rotation.x = power * Math.cos(f.yaw);
    f.g.rotation.z = -power * Math.sin(f.yaw);
    f.g.rotation.y = (f.style === 'slash' ? 0.42 : f.style === 'draw' ? -0.28 : 0) * phase;
    f.g.position.y += f.style === 'cast' ? 0.11 * phase : 0;
    const cut = swingBody(f, gdt, !!o.dead);
    if (cut) {
      f.g.rotation.set(cut.lean * Math.cos(f.yaw), cut.turn, -cut.lean * Math.sin(f.yaw));
      f.g.position.y += cut.rise;
      swingArm(f, cut);
    }
  }
  // Whirlwind (js/classskills.js): round and round, and still again after.
  if (o.spin && !o.dead && fxOn()) f.g.rotation.y = -R.t * 11;
  else if (f.whirled) f.g.rotation.y = 0;
  f.whirled = !!o.spin;
}
