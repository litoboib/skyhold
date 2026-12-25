// A battle's 3D scene: stone halls, their floors and walls. Called by d3Build (js/delve3d.js).
import { have } from './core.js';
import { T3S } from './dom.js';
import { DCELL } from './delvewalk.js';
import { t3Batch } from './town3dkit.js';
import { D3, D3WALL, d3FogAll, d3Fogged, d3Tex } from './delve3d.js';

// Stone halls: a floor quad on every walkable cell, and walls on every solid cell beside one,
// with faces only where they can be seen. Texture coordinates follow the level, so the stone
// runs on across cells.
export function d3Halls() {
  have(D3);
  const m = D3.R.map,
    C = m.cols,
    S3 = DCELL * T3S,
    pillar = new Set(m.pillars.map(p => Math.floor(p.y / DCELL) * C + Math.floor(p.x / DCELL))),
    open = (c, r) =>
      c >= 0 && r >= 0 && c < C && r < m.rows && (!!m.grid[r * C + c] || pillar.has(r * C + c)),
    wallAt = (c, r) => {
      if (c < 0 || r < 0 || c >= C || r >= m.rows || open(c, r)) return false;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) if (open(c + dc, r + dr)) return true;
      return false;
    };
  const floor = { p: [], n: [], u: [] },
    wall = { p: [], n: [], u: [] },
    top = { p: [], n: [], u: [] },
    quad = (b, pts, n, uvs) => {
      [0, 1, 2, 0, 2, 3].forEach(i => {
        b.p.push(...pts[i]);
        b.n.push(...n);
        b.u.push(...uvs[i]);
      });
    };
  for (let r = 0; r < m.rows; r++)
    for (let c = 0; c < C; c++) {
      const x0 = c * S3,
        z0 = r * S3,
        x1 = x0 + S3,
        z1 = z0 + S3;
      if (open(c, r))
        quad(
          floor,
          [
            [x0, 0, z0],
            [x0, 0, z1],
            [x1, 0, z1],
            [x1, 0, z0],
          ],
          [0, 1, 0],
          [
            [x0 / 1.5, z0 / 1.5],
            [x0 / 1.5, z1 / 1.5],
            [x1 / 1.5, z1 / 1.5],
            [x1 / 1.5, z0 / 1.5],
          ],
        );
      else if (wallAt(c, r)) {
        const H = D3WALL,
          v = H / 1.2;
        quad(
          top,
          [
            [x0, H, z0],
            [x0, H, z1],
            [x1, H, z1],
            [x1, H, z0],
          ],
          [0, 1, 0],
          [
            [0, 0],
            [0, 1],
            [1, 1],
            [1, 0],
          ],
        );
        // A face toward each side that is not wall.
        if (!wallAt(c, r + 1))
          quad(
            wall,
            [
              [x0, H, z1],
              [x0, 0, z1],
              [x1, 0, z1],
              [x1, H, z1],
            ],
            [0, 0, 1],
            [
              [x0 / 1.2, v],
              [x0 / 1.2, 0],
              [x1 / 1.2, 0],
              [x1 / 1.2, v],
            ],
          );
        if (!wallAt(c, r - 1))
          quad(
            wall,
            [
              [x1, H, z0],
              [x1, 0, z0],
              [x0, 0, z0],
              [x0, H, z0],
            ],
            [0, 0, -1],
            [
              [x1 / 1.2, v],
              [x1 / 1.2, 0],
              [x0 / 1.2, 0],
              [x0 / 1.2, v],
            ],
          );
        if (!wallAt(c + 1, r))
          quad(
            wall,
            [
              [x1, H, z1],
              [x1, 0, z1],
              [x1, 0, z0],
              [x1, H, z0],
            ],
            [1, 0, 0],
            [
              [z1 / 1.2, v],
              [z1 / 1.2, 0],
              [z0 / 1.2, 0],
              [z0 / 1.2, v],
            ],
          );
        if (!wallAt(c - 1, r))
          quad(
            wall,
            [
              [x0, H, z0],
              [x0, 0, z0],
              [x0, 0, z1],
              [x0, H, z1],
            ],
            [-1, 0, 0],
            [
              [z0 / 1.2, v],
              [z0 / 1.2, 0],
              [z1 / 1.2, 0],
              [z1 / 1.2, v],
            ],
          );
      }
    }
  have(D3);
  const scene = D3.scene,
    mesh = (b, mat, cut) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      const o = new THREE.Mesh(g, d3Fogged(mat, cut));
      o.receiveShadow = true;
      o.castShadow = b !== floor;
      scene.add(o);
      return o;
    };
  mesh(
    floor,
    new THREE.MeshLambertMaterial({ map: d3Tex('cobblestoneAlternative'), color: 0x8a8278 }),
  );
  mesh(wall, new THREE.MeshLambertMaterial({ map: d3Tex('cobblestone'), color: 0x9a8e80 }), true);
  mesh(top, new THREE.MeshLambertMaterial({ color: 0x2b2622 }), true);
  // Steps up to the portal in the entrance hall.
  const en = m.rooms[0],
    b = t3Batch();
  b.add('stairs-stone', (en.x + en.w / 2) * T3S, 0, (en.y + en.h) * T3S - 1.1, 2, [2.4, 1.5, 1.5]);
  // Pillars, and broken stone on the floors.
  m.pillars.forEach(p => b.add('column', p.x * T3S, 0, p.y * T3S, 0, [3.4, 1.35, 3.4]));
  m.rubble.forEach(
    (r, i) => i % 3 || b.add('bricks', r.x * T3S, 0, r.y * T3S, i, 0.35 + r.s * 0.06),
  );
  D3.scene.add(d3FogAll(b.done()));
}
