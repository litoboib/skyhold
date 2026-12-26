// Dungeons in 3D: the green flow of a heal over time around a champion (made with their figure in
// js/delve3dfig.js, moved every frame from there).
import { have } from './core.js';
import { T3 } from './town3d.js';
import { t3DrawnTex } from './town3dkit.js';
import { R } from './raid.js';

// A faint green swirl turning on the ground under a champion and soft streaks rising around them,
// while a heal-over-time spell works on them (fading in as it starts and out as it ends).
// Its two pictures are drawn once and shared.
function d3FlowTex(key, w, h, draw) {
  have(T3);
  T3.dtex = T3.dtex || {};
  if (T3.dtex[key]) return T3.dtex[key];
  return (T3.dtex[key] = t3DrawnTex(w, h, draw));
}
const FLOW = { disc: 0.55, rise: 0.55, fade: 4, turn: 1.1, climb: 0.45 };
export function d3Flow() {
  const swirl = d3FlowTex('flow-swirl', 128, 128, g => {
      // Three arms curling out from the middle, each a trail of soft dots.
      for (let a = 0; a < 3; a++)
        for (let t = 0; t <= 1; t += 0.02) {
          const ang = (a * 2 * Math.PI) / 3 + t * Math.PI * 1.3,
            r = 14 + t * 44,
            x = 64 + Math.cos(ang) * r,
            y = 64 + Math.sin(ang) * r,
            s = 3 + t * 5,
            gr = g.createRadialGradient(x, y, 0, x, y, s);
          gr.addColorStop(0, `rgba(170,255,190,${0.35 * (1 - t * 0.6)})`);
          gr.addColorStop(1, 'rgba(120,255,160,0)');
          g.fillStyle = gr;
          g.fillRect(x - s, y - s, s * 2, s * 2);
        }
    }),
    streaks = d3FlowTex('flow-rise', 64, 128, g => {
      // Thin upright strokes, brightest low down and gone at the top.
      for (let i = 0; i < 9; i++) {
        const x = 3 + i * 7 + ((i * 5) % 3),
          y0 = (i * 37) % 128,
          len = 30 + ((i * 13) % 30),
          gr = g.createLinearGradient(0, y0, 0, y0 + len);
        gr.addColorStop(0, 'rgba(150,255,180,0)');
        gr.addColorStop(0.5, 'rgba(150,255,180,0.8)');
        gr.addColorStop(1, 'rgba(150,255,180,0)');
        g.fillStyle = gr;
        g.fillRect(x, y0, 2, len);
        if (y0 + len > 128) g.fillRect(x, y0 - 128, 2, len);
      }
      const fade = g.createLinearGradient(0, 0, 0, 128);
      fade.addColorStop(0, 'rgba(0,0,0,1)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = fade;
      g.fillRect(0, 0, 64, 128);
    });
  streaks.wrapS = streaks.wrapT = THREE.RepeatWrapping;
  const mat = map =>
      new THREE.MeshBasicMaterial({
        map,
        color: 0x9dffb8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    grp = new THREE.Group(),
    disc = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mat(swirl)),
    rise = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.15, 16, 1, true), mat(streaks));
  disc.renderOrder = rise.renderOrder = 0.75; // (over the rings, js/delve3dpaint.js)
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.03;
  rise.position.y = 0.6;
  grp.add(disc, rise);
  grp.visible = false;
  grp.userData = { disc, rise, a: 0 };
  return grp;
}
// Each frame: strength from the champion's heal-over-time spells, fading over the last seconds.
export function d3FlowStep(u, flow, dt) {
  const d = flow.userData,
    left = u.dead ? 0 : Math.max(0, ...(u.hots || []).map(h => h.left)),
    want = Math.min(1, left / 2);
  d.a += (want - d.a) * Math.min(1, dt * FLOW.fade);
  flow.visible = d.a > 0.02;
  if (!flow.visible) return;
  d.disc.material.opacity = FLOW.disc * d.a;
  d.rise.material.opacity = FLOW.rise * d.a;
  d.disc.rotation.z -= dt * FLOW.turn;
  // (the streaks' picture is shared, so it follows the battle's clock, not each figure)
  d.rise.material.map.offset.y = -((R.t * FLOW.climb) % 1);
}
