// Building interiors in 3D, what everything in a room is made from: materials, simple shapes,
// flames and their light, and Quaternius' furniture fitted to its space (i3Kit).

import { have } from './core.js';
import { T3 } from './town3d.js';
import { T3Q } from './town3dfig.js';
import { d3Tex } from './delve3d.js';
import { d3Flame } from './delve3dprops.js';
import { I3 } from './inside3d.js';

export function i3Mat(col, o = {}) {
  return new THREE.MeshLambertMaterial({ color: col, ...o });
}
// A box with its base at y0, centred on (x, z), sizes in 3D units.
export function i3Box(g, mat, x, y0, z, w, h, d) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y0 + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
export function i3Cyl(g, mat, x, y0, z, rt, rb, h, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y0 + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
export function i3Ball(g, mat, x, y, z, r, sy = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat);
  m.position.set(x, y, z);
  m.scale.y = sy;
  m.castShadow = true;
  g.add(m);
  return m;
}
// A textured material whose texture repeats once per 3D unit of the geometry it is put on.
export function i3TexMesh(geo, name, col, ux, uy) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ux, uv.getY(i) * uy);
  const m = new THREE.Mesh(geo, i3Mat(col, { map: d3Tex(name) }));
  m.receiveShadow = true;
  return m;
}
export function i3Flame(g, x, y, z, s) {
  have(I3);
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: d3Flame(),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  sp.scale.set(s * 0.66, s, 1);
  sp.position.set(x, y + s * 0.4, z);
  sp.userData.flame = { y: y + s * 0.4, s };
  g.add(sp);
  I3.flames.push(sp);
  return sp;
}
// Light from a fire, candle or orb: a few of these at most.
export function i3Light(x, y, z, col, power, range) {
  have(I3);
  if (I3.lights.length >= 4) return;
  const l = new THREE.PointLight(col, power, range, 1.6);
  l.position.set(x, y, z);
  l.userData.base = power;
  I3.scene.add(l);
  I3.lights.push(l);
}

// A piece of Quaternius' furniture (n is p: and its name, packed by scripts/props3d.mjs), fitted to the space
// it stands in: by default sized as the champions are (T3Q) but never past the w × d it was given;
// with fill, stretched to exactly w × d (fill 'x': only along w), and to height h if given. Its base sits at y0. False
// when the piece is not packed, so the drawn shapes stand in.
const I3BOX = new Map();
export function i3Kit(g, n, w, d, o = {}) {
  have(T3);
  const parts = T3.kit[n];
  if (!parts) return false;
  let b = I3BOX.get(n);
  if (!b) {
    b = new THREE.Box3();
    parts.forEach(p => {
      p.geo.computeBoundingBox();
      const pb = p.geo.boundingBox;
      if (pb) b.union(pb);
    });
    I3BOX.set(n, b);
  }
  const size = b.getSize(new THREE.Vector3()),
    turn = o.turn ? 1 : 0, // a quarter turn: the piece's x along the room's depth
    bx = turn ? size.z : size.x,
    bz = turn ? size.x : size.z,
    k = Math.min(T3Q * (o.s || 1), w / bx, d / bz),
    sx = o.fill ? w / bx : k,
    sz = o.fill === true ? d / bz : k,
    sy = o.h ? o.h / size.y : o.fill ? Math.min(sx, sz) : k;
  const m4 = new THREE.Matrix4().compose(
      new THREE.Vector3(o.x || 0, o.y0 || 0, o.z || 0),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (turn * Math.PI) / 2),
      new THREE.Vector3(turn ? sz : sx, sy, turn ? sx : sz),
    ),
    // the piece's centre on the floor, at the origin before it is moved
    c = new THREE.Matrix4().makeTranslation(
      -(b.min.x + b.max.x) / 2,
      -b.min.y,
      -(b.min.z + b.max.z) / 2,
    );
  m4.multiply(c);
  parts.forEach(p => {
    const m = new THREE.Mesh(p.geo.clone().applyMatrix4(m4), p.mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  });
  return size.y * sy;
}
