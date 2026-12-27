// The shopkeepers of Stonebridge: who stands in which building, and how they greet your champion.

import { t } from './text.js';
import { BLD } from './buildings.js';
import { WORKS } from './works.js';
import { S } from './core.js';
import { SET } from './settings.js';
import { PLACES } from './stonebridgeplaces.js';
import { heightAt } from './stonebridgeground.js';
import { bodySeen, shadeBody, sleeps } from './shade3d.js';
import { placeMatrix } from './square3dplaces.js';
import { SQ } from './square3d.js';
import { squeeze } from './squeeze3d.js';
import { CARTS } from './stonebridge.js';
import { worldNow } from './clock.js';
import { placedAt } from './stonebridgespots.js';
import { T3 } from './town3d.js';
import { t3Man, townTall } from './town3dfig.js';
import { championFace } from './hero.js';
import { figFaceOf } from './fig3d.js';

// Between the shafts of the goods cart on the Great Square, facing its load.
const byCart = (/** @type {readonly number[]} */ [x, z, yaw]) => [
  x + 1.035 * Math.sin(yaw),
  z + 1.035 * Math.cos(yaw),
  yaw + Math.PI,
];

// The people who keep the shops: their model (assets/packs/town-<model>.glb), the building they
// stand in, where in it (across and along its open front, as parts of its half-width and
// half-depth: 0, 0 is its middle, 0, 1 its front edge), the animation they stand with and the one
// they greet with when your champion comes within greet units; their post (title), what they say
// when you talk to them (line) and what they call out as you pass (says), by their keys in
// js/text.js; busy: line when their building has workers, forge: both when it is the Forge. name: a personal name's key, once the owner has chosen one.
// stand: a spot of their own out of doors, [x, z, yaw], for one with no building, or who
// keeps one from beside it; hours: from when to
// when they are there (else always).
// tall: their height, as a share of your champion's.
// One without a model of their own is drawn as a townsperson, from the game's own figures (look).
/** @type {{ model?: string, look?: any, brightness?: number, tall?: number, at?: string, spot?: number[],
 *   stand?: number[], hours?: number[], idle: string,
 *   hello: string, greet: number, name?: string, title: string, line?: string, says?: string, busy?: string,
 *   forge?: { line: string, says: string } }[]} */
export const KEEPERS = [
  {
    model: 'npc-guild-master',
    name: 'sq.name.guild',
    title: 'sq.title.guild',
    line: 'sq.keeper.guild',
    says: 'sq.call.guild',
    brightness: 2.25,
    at: 'explorers-guild',
    spot: [-0.44, 1.13],
    idle: 'idle',
    hello: 'agree',
    greet: 4,
  },
  {
    model: 'npc-blacksmith',
    name: 'sq.name.smith',
    title: 'sq.title.smith',
    line: 'sq.keeper.smith',
    says: 'sq.call.smith',
    busy: 'sq.keeper.smith.busy',
    forge: { line: 'sq.keeper.smith.forge', says: 'sq.call.smith.forge' },
    // (He stands under the forge's roof, in its shadow: without this he is a dark shape.)
    brightness: 2.25,
    at: 'blacksmith',
    spot: [-0.35, 0.72],
    idle: 'idle',
    hello: 'agree',
    greet: 4,
  },
  {
    model: 'npc-enchanter',
    title: 'sq.title.enchanter',
    line: 'sq.keeper.enchanter',
    says: 'sq.call.enchanter',
    brightness: 3, // (he stands in the houses' shadow)
    tall: 1.1, // (his hat stands over his head)
    at: 'enchanter',
    stand: [-34.6, 14.3, 0.4], // (on the open paving by his shop, clear of its lamps)
    idle: 'Idle_3',
    hello: 'Big_Wave_Hello',
    greet: 4,
  },
  {
    model: 'npc-merchant',
    title: 'sq.title.merchant',
    brightness: 2,
    stand: byCart(CARTS[0]),
    hours: [7, 18],
    idle: 'Idle_4',
    hello: 'Wave_One_Hand',
    greet: 4,
  },
  {
    look: { role: 'damage', col: '#a65a48', look: { frame: 2, cut: 3, hair: 4, skin: 1 } },
    name: 'sq.name.inn',
    title: 'sq.title.inn',
    line: 'sq.keeper.inn',
    says: 'sq.call.inn',
    at: 'budget-inn',
    spot: [0.3, 1.12],
    idle: 'idle',
    hello: 'idle',
    greet: 4,
  },
];
/** Where shopkeeper k stands in the building placed at `place`, and which way its front looks. */
function keeperSpot(/** @type {typeof KEEPERS[number]} */ k, /** @type {number[]} */ place) {
  if (k.stand) return { x: k.stand[0], z: k.stand[1], yaw: k.stand[2] };
  const m = placeMatrix(place),
    [across, along] = k.spot || [0, 0],
    box = PLACES.models[k.at || ''].box,
    at = new THREE.Vector3(
      (box[0] + box[3]) / 2 + ((box[3] - box[0]) / 2) * across,
      0,
      (box[2] + box[5]) / 2 + ((box[5] - box[2]) / 2) * along,
    ).applyMatrix4(m),
    front = new THREE.Vector3(0, 0, 1).transformDirection(m);
  return { x: at.x, z: at.z, yaw: Math.atan2(front.x, front.z) };
}
/** What a shopkeeper is called, in words: their own name if they have one, and their post. The
 * label over their head and the box they talk in both show it from here. */
export const keeperCalled = (/** @type {typeof KEEPERS[number]} */ k) => ({
  name: k.name ? t(k.name) : '',
  title: t(k.title),
});
/** As a champion's shape, for the figure and the face of one who has no model. */
const asChampion = (/** @type {typeof KEEPERS[number]} */ k) =>
  /** @type {Champion} */ ({
    ...{ name: t(k.title), star: 1, tier: 0, hero: true, plain: true, eq: {}, inv: [] },
    ...k.look,
  });
// Those drawn as townspeople come once the town and the champions' figures are there.
function townsfolkKeepers() {
  if (!SQ.scene || !T3?.ready) return;
  for (const k of KEEPERS) {
    const place = k.look && k.at && placedAt(k.at);
    if (!place || SQ.keepers.some(p => p.k === k)) continue;
    const { x, z, yaw } = keeperSpot(k, place);
    keeperStand(k, x, z, yaw);
  }
}
/**
 * Stands someone drawn as a townsperson at (x, z), looking along yaw, among the shopkeepers: they
 * get a name over their head and a face to speak with. k: their look, name and title, as in KEEPERS.
 * @param {any} k @param {number} x @param {number} z @param {number} yaw
 */
export function keeperStand(k, x, z, yaw) {
  const f = t3Man({ c: asChampion(k), x: 0, y: 0 }, SQ.scene);
  f.ring.visible = false;
  f.g.position.set(x, heightAt(x, z), z);
  f.o.rotation.y = yaw;
  townTall(f);
  shadeBody(f.g);
  const p = {
    ...{ k, holder: f.g, mixer: f.mixer, near: false, seen: true, late: 0 },
    act: { idle: f.act.idle, hello: null },
  };
  sleeps(f.g, () => !p.seen);
  SQ.keepers.push(p);
  return p;
}
/** A shopkeeper's face, for the boxes they speak in. */
export const keeperFace = (/** @type {any} */ p, later = false) =>
  p.k.look ? championFace(asChampion(p.k), later) : figFaceOf(p.k.model, p.holder, later);
// A shopkeeper in their building, facing out of its front, as tall as your champion.
export function sqKeeper(
  /** @type {typeof KEEPERS[number]} */ k,
  /** @type {any} */ g,
  /** @type {number[]} */ place, // (of their building, if they keep one)
) {
  const local = keeperSpot(k, place),
    o = g.scene;
  o.traverse((/** @type {any} */ p) => {
    if (!p.isMesh) return;
    p.material = new THREE.MeshLambertMaterial({
      map: squeeze(p.material.map, { once: true }),
    });
    p.material.color.setScalar(k.brightness ?? 1);
    p.castShadow = p.receiveShadow = true;
    p.frustumCulled = false;
  });
  o.updateMatrixWorld(true);
  const own = new THREE.Box3().setFromObject(o),
    tall = new THREE.Box3().setFromObject(SQ.fig ? SQ.fig.g : o),
    h = (k.tall ?? 1) * (tall.isEmpty() ? 1.75 : tall.max.y - tall.min.y),
    holder = new THREE.Group();
  o.scale.setScalar(h / (own.max.y - own.min.y || 1));
  o.position.y = -own.min.y * o.scale.y;
  holder.add(o);
  holder.position.set(local.x, heightAt(local.x, local.z), local.z);
  holder.rotation.y = local.yaw;
  SQ.scene.add(holder);
  // (their body is worked out where they stand before they may sleep out of view: a model that
  // comes while its shop is out of sight would else keep the shape it had before it was placed)
  holder.updateMatrixWorld(true);
  shadeBody(holder);
  const mixer = new THREE.AnimationMixer(o),
    clip = (/** @type {string} */ n) =>
      g.animations.find((/** @type {any} */ a) => a.name === n) || g.animations[0],
    act = {
      idle: g.animations.length ? mixer.clipAction(clip(k.idle)) : null,
      hello: g.animations.length ? mixer.clipAction(clip(k.hello)) : null,
    };
  if (act.idle) act.idle.play();
  if (act.hello) {
    act.hello.setLoop(THREE.LoopOnce, 1);
    act.hello.clampWhenFinished = false;
    // Back to standing once the greeting is done.
    mixer.addEventListener('finished', () => {
      if (act.idle) act.idle.reset().fadeIn(0.3).play();
      if (act.hello) act.hello.fadeOut(0.3);
    });
  }
  const p = { k, holder, mixer, act, near: false, seen: true, late: 0 };
  sleeps(holder, () => !p.seen);
  SQ.keepers.push(p);
}
/**
 * A shopkeeper's words (line or says) in place q. The smith stands in whichever of the smithy and
 * the Forge has the building (OWN in js/stonebridgespots.js), and only a smithy makes gear.
 * @param {typeof KEEPERS[number]} k @param {'line' | 'says'} what @param {any} q
 */
export function keeperWords(k, what, q) {
  // Nothing is built for this workshop yet (WAITS in js/stonebridgespots.js): they say so.
  if (q?.wait) return t('sbm.wait.' + q.key, { name: BLD[q.wait].n });
  const p = q?.p,
    busy = what === 'line' && p?.w?.length ? k.busy : '',
    key = (p?.k === 'forge' && k.forge?.[what]) || busy || k[what];
  return t(key, { ...WORKS.gear, now: Math.round(100 * WORKS.forge * (S.b?.forge || 0)) });
}
/** The shopkeeper who speaks for place q (js/townwalk.js): one standing in its building, if it is whole. */
export const keeperOf = (/** @type {any} */ q) =>
  (q?.model && !(q.p && q.p.hp <= 0) && SQ.keepers.find(p => p.k.at === q.model)) || null;
// Each shopkeeper stands; one greets your champion as they come up to the shop.
export function sqKeepers(/** @type {number} */ dt) {
  townsfolkKeepers();
  const hour = new Date(worldNow()).getHours();
  for (const p of SQ.keepers) {
    const [from, to] = p.k.hours || [0, 24];
    p.holder.visible = hour >= from && hour < to;
    const near =
      p.holder.visible &&
      Math.hypot(p.holder.position.x - SQ.x, p.holder.position.z - SQ.z) < p.k.greet + 0.5;
    if (near && !p.near && p.act.hello && p.act.idle) {
      p.act.hello.reset().fadeIn(0.3).play();
      p.act.idle.fadeOut(0.3);
    }
    p.near = near;
    // (Out of view they keep still, and catch up on coming into it; a greeting always plays.)
    p.seen = near || bodySeen(p.holder);
    p.late += dt;
    if (!p.seen) continue;
    if (SET.anim !== false) p.mixer.update(p.late);
    p.late = 0;
  }
}
