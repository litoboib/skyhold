// Two layers at the district wall, animated by the same clock as the fountain.
import { TERRACE } from './stonebridge.js';
import { edgeLeft } from './stonebridgeground.js';
import { t3DrawnTex } from './town3dkit.js';
import { SQ } from './square3d.js';

// A seamless bank of rolling fog, rising against the walls. Fade both margins
// to avoid a hard boundary where the town gives way to the sky.
function mistBank(radius) {
  let seed = 3187;
  const pick = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const map = t3DrawnTex(384, 192, g => {
    for (let i = 0; i < 100; i++) {
      const x = pick() * 384,
        y = pick() * 192,
        r = 10 + pick() * 38;
      for (const u of [x, x - 384, x + 384]) {
        const cloud = g.createRadialGradient(u, y, 0, u, y, r);
        cloud.addColorStop(0, '#ffffff99');
        cloud.addColorStop(1, '#ffffff00');
        g.fillStyle = cloud;
        g.fillRect(u - r, y - r, r * 2, r * 2);
      }
    }
    g.globalCompositeOperation = 'destination-in';
    const band = g.createLinearGradient(0, 0, 0, 192);
    band.addColorStop(0, 'transparent');
    band.addColorStop(0.46, 'white');
    band.addColorStop(0.64, '#ffffffcc');
    band.addColorStop(1, 'transparent');
    g.fillStyle = band;
    g.fillRect(0, 0, 384, 192);
  });
  map.wrapS = THREE.RepeatWrapping;
  const n = 128,
    geo = new THREE.RingGeometry(radius - 1, radius + 20, n);
  for (let i = 0; i <= n; i++) {
    geo.attributes.uv.setXY(i, (10 * i) / n, 0);
    geo.attributes.uv.setXY(n + i + 1, (10 * i) / n, 1);
    geo.attributes.position.setZ(n + i + 1, 8.6);
  }
  const bank = new THREE.Mesh(
    geo.rotateX(-Math.PI / 2).translate(0, 0.1, 0),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false,
      opacity: 0.85,
    }),
  );
  return { bank, drift: map.offset };
}

// Fade the last few paving stones into the actual sky colour. The alpha strip
// wraps in the direction of the road around town, never across a doorway.
export function edgeMist(scene, radius) {
  const map = t3DrawnTex(512, 96, g => {
    for (let x = 0; x < 512; x++) {
      const t = (x * Math.PI) / 256,
        u = 0.23 + 0.08 * Math.sin(3 * t) + 0.1 * Math.sin(7 * t + 1) + 0.04 * Math.sin(15 * t),
        fade = g.createLinearGradient(0, 96, 0, 0);
      fade.addColorStop(0, '#ffffff00');
      fade.addColorStop(u, '#ffffff12');
      fade.addColorStop(u + 0.28, '#ffffff63');
      fade.addColorStop(0.84, '#ffffffff');
      g.fillStyle = fade;
      g.fillRect(x, 0, 1, 96);
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  const T = TERRACE,
    rad = Math.PI / 180;
  function veil(y, start, span) {
    const count = 128;
    const geo = new THREE.RingGeometry(radius - 1.1, radius + 2.4, count, 1, start, span);
    const uv = geo.attributes.uv;
    for (let i = 0; i <= count; i++) {
      const s = ((start + (span * i) / count) * 3) / Math.PI;
      uv.setXY(i, s, 0);
      uv.setXY(i + count + 1, s, 1);
    }
    return geo.rotateX(-Math.PI / 2).translate(0, y + 0.05, 0);
  }
  const ribbon = new THREE.Mesh(
    THREE.mergeGeometries([
      veil(0, 0, 2 * Math.PI),
      veil(T.height, (90 - T.to) * rad, ((T.to - T.from + 360) % 360) * rad),
    ]),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  ribbon.name = 'District mist';
  ribbon.renderOrder = -1;
  const { bank, drift } = mistBank(radius);
  const haze = new THREE.Color(0.74, 0.8, 0.6);
  bank.name = 'Drifting mist';
  scene.add(ribbon, bank);
  return time => {
    ribbon.visible = bank.visible = edgeLeft(SQ.x, SQ.z) < 24;
    if (!ribbon.visible) return;
    // (toward the meadow's green, square3dtrim.js: sky blue lay round the wall like a moat)
    ribbon.material.color.copy(scene.background).multiply(haze);
    bank.material.color.copy(scene.background).multiplyScalar(2.4).multiply(haze);
    drift.x = time * 0.004;
    map.offset.x = time * 0.007;
  };
}
