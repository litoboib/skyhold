// The names over Stonebridge's places (js/square3dplaces.js): the cards themselves, what each
// says, and which of them have room on the view this frame beside the controls, your champion,
// the people's names and the door's label (js/nearby.js).
import { t } from './text.js';
import { BLD } from './buildings.js';
import { S } from './core.js';
import { t3DrawnTex } from './town3dkit.js';
import { headsPlace } from './square3dtalk.js';

// Names show over places this near your champion.
const NAME_NEAR = 17;

// A name tag: words on a small dark card that always faces the camera.
export function tag(/** @type {string} */ text) {
  let card = 0;
  const W = 512,
    H = 72,
    tex = t3DrawnTex(W, H, g => {
      g.font = 'bold 34px system-ui, sans-serif';
      const w = Math.min(W - 8, g.measureText(text).width + 36);
      card = w + 3; // Include the border, leave out the clear ends of the texture.
      g.fillStyle = 'rgba(18, 22, 26, 0.82)';
      g.beginPath();
      g.roundRect((W - w) / 2, 6, w, H - 12, 14);
      g.fill();
      g.strokeStyle = '#937746';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#f6e6c8';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, W / 2, H / 2 + 1, W - 40);
    }),
    s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }),
    );
  s.userData.card = card;
  s.visible = false;
  s.renderOrder = 10;
  return s;
}
// A short name for a place, with its level where it has one.
export function nameOf(/** @type {any} */ q) {
  if (q.empty) return t('sq.lot');
  if (q.p) return `${BLD[q.p.k].e} ${BLD[q.p.k].n} · ${q.p.l}`;
  return t('sq.place.' + q.key);
}

// Keep the panel name unchanged. Its repair message already says what happened.
export function buildingTag(/** @type {any} */ q) {
  const building = q.key === 'lodge' ? S.lodge : q.p;
  if (building && building.hp <= 0) {
    const name = q.p ? BLD[q.p.k].n : t('map.lodge');
    return tag(t('sq.wrecked', { name }));
  }
  return tag(nameOf(q));
}

// What may lie over the view besides, wherever it is in the page. (Lists that keep themselves up to
// date: looking through the page for them was nearly half the work of placing the names.)
const OVER = ['sqLens', 'tk-box', 'tk-acts', 'callbox', 'nbub', 'stick-home'].map(k =>
  document.getElementsByClassName(k),
);
// Share the space left by the controls, the champion and the roof signs with the door label.
const occupied = /** @type {DOMRect[]} */ ([]);
/** Keeps a spot on the view for something drawn this frame. */
export const claim = (/** @type {DOMRect} */ box) => occupied.push(box);
export function fits(/** @type {DOMRect} */ box) {
  return !occupied.some(
    r =>
      box.right + 4 > r.left &&
      box.left - 4 < r.right &&
      box.bottom + 4 > r.top &&
      box.top - 4 < r.bottom,
  );
}
export function placeNames(
  /** @type {any} */ cam,
  /** @type {any} */ eye,
  /** @type {import('./square3dplaces.js').SbPlace[]} */ list,
) {
  const view = document.getElementById('tcv')?.getBoundingClientRect();
  if (!view?.height) return;
  const { width: W, height: H } = view;
  occupied.length = 0;
  const keepOff = (/** @type {any} */ el) => {
    const r = el?.getBoundingClientRect();
    if (r?.width && r.height)
      occupied.push(new DOMRect(r.left - view.left, r.top - view.top, r.width, r.height));
  };
  keepOff(document.getElementById('fsay'));
  keepOff(document.getElementById('tbar'));
  const panel = document.getElementById('tpan');
  if (!panel?.classList.contains('tk')) keepOff(panel);
  for (const all of OVER) for (const el of all) if (!el.classList.contains('off')) keepOff(el);
  // (The stores: one row of small chips.)
  const chips = document.querySelector('#thud .hud'),
    first = chips?.firstElementChild?.getBoundingClientRect(),
    last = chips?.lastElementChild?.getBoundingClientRect();
  if (first && last)
    occupied.push(
      new DOMRect(
        first.left - view.left,
        first.top - view.top,
        last.right - first.left,
        last.height,
      ),
    );
  cam.updateMatrixWorld();
  const head = new THREE.Vector3(eye.x, eye.y + 0.5, eye.z).project(cam),
    foot = new THREE.Vector3(eye.x, eye.y - 1, eye.z).project(cam);
  occupied.push(
    new DOMRect(
      ((head.x + 1) * W) / 2 - 44,
      ((1 - head.y) * H) / 2 - 18,
      88,
      ((head.y - foot.y) * H) / 2 + 30,
    ),
  );
  headsPlace(cam, W, H);
  // Let the closest door win when two signs would overlap.
  const distance = p => Math.hypot(p.door[0] - eye.x, p.door[1] - eye.z);
  const near = list.filter(({ tag }) => {
    if (!tag) return false;
    tag.visible = false;
    return Math.hypot(tag.position.x - eye.x, tag.position.z - eye.z) < NAME_NEAR;
  });
  for (const { tag } of near.sort((a, b) => distance(a) - distance(b))) {
    const v = tag.position.clone().applyMatrix4(cam.matrixWorldInverse),
      depth = -v.z;
    if (depth <= cam.near || depth >= cam.far) continue;
    v.applyMatrix4(cam.projectionMatrix);
    // Keep the painted letters at 12–15 screen pixels even under a close roof.
    const px = Math.min(15, Math.max(12, H / 30)) / 34,
      w = tag.userData.card * px,
      h = tag.material.map.image.height * px,
      box = new DOMRect(((1 + v.x) * W) / 2 - w / 2, ((1 - v.y) * H) / 2 - h / 2, w, h);
    if (box.left < 6 || box.right > W - 6 || box.top < 36 || box.bottom > H - 54 || !fits(box))
      continue;
    const scale = (px * 2 * depth) / (H * cam.projectionMatrix.elements[5]),
      image = tag.material.map.image;
    tag.scale.set(image.width * scale, image.height * scale, 1);
    tag.visible = true;
    occupied.push(box);
  }
}
// Use the door first, then step beside it if the name would hide the champion or another sign.
export function sbDoorName(x, y, w, W, H) {
  const clampX = a => Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, a)),
    clampY = b => Math.max(45, Math.min(H - 63, b));
  for (const dy of [0, -24, 24, -48, 48, -72, 72]) {
    for (const dx of [0, w / 2 + 52, -w / 2 - 52]) {
      const cx = clampX(x + dx),
        cy = clampY(y + dy);
      if (fits(new DOMRect(cx - w / 2, cy - 9, w, 18))) return [cx, cy];
    }
  }
  return [clampX(x), clampY(y)];
}
