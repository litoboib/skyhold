// The camera every 3D view looks through, and the size of the picture (js/town3d.js has the
// renderer they share).
import { have } from './core.js';
import { T3 } from './town3d.js';
import { gfxDpr } from './town3dgfx.js';

// The game camera, measured from the owner's screenshots of their reference (an action RPG on the
// same folding phone, held sideways; 26 December 2026): looking down at 45 degrees (posts, people and
// barrel lids agree on 40 to 50), the screen's short side seeing 37 degrees and SPAN units across
// where the camera looks, so a champion (1.3 tall) is 15% of that side from head to foot, and the
// middle of the picture is `body` of the way up them. On an upright phone or a folding phone's square
// inner screen the same rule holds for the short side, so a champion is the same share of the screen
// everywhere and taller or wider screens see more. Town, battles and the Mist all use it.
export const CAM3 = { pitch: (45 * Math.PI) / 180, fov: 37, span: 6.65, body: 0.35 };
/** How far back the camera stands for CAM3's view. */
export const camDist = () => CAM3.span / (2 * Math.tan((CAM3.fov * Math.PI) / 360));
/**
 * Points a camera at look the CAM3 way, for a W x H view, offset by (jx, jz) for a jolt.
 * @param {import('three').PerspectiveCamera} cam @param {number} W @param {number} H
 * @param {{x: number, y: number, z: number}} look
 */
export function camAim(cam, W, H, look, jx = 0, jz = 0) {
  const d = camDist(),
    half = Math.tan((CAM3.fov * Math.PI) / 360);
  cam.aspect = W / H;
  cam.fov = H > W ? (360 / Math.PI) * Math.atan(half / cam.aspect) : CAM3.fov;
  cam.position.set(
    look.x + jx,
    look.y + d * Math.sin(CAM3.pitch),
    look.z + jz + d * Math.cos(CAM3.pitch),
  );
  cam.lookAt(look.x + jx, look.y, look.z + jz);
  cam.updateProjectionMatrix();
}
/**
 * How far north of a champion's feet the camera looks at the ground for the right part of their
 * body (CAM3.body of their height, 1.3 where nothing else is said) to be the middle of the picture,
 * on a screen of any size.
 */
export const camBody = (tall = 1.3) => (CAM3.body * tall) / Math.tan(CAM3.pitch);
/** How far the ground at the bottom edge of a W x H view lies south of where the camera looks. */
export function camSouth(W, H) {
  const d = camDist(),
    half = Math.tan((CAM3.fov * Math.PI) / 360),
    vhalf = H > W ? Math.atan(half / (W / H)) : Math.atan(half);
  return d * Math.cos(CAM3.pitch) - (d * Math.sin(CAM3.pitch)) / Math.tan(CAM3.pitch + vhalf);
}
// Sizes the 3D view to W x H on screen, at the graphics setting's pixel ratio, when it is not
// that size already.
/** @param {number} W @param {number} H */
export function t3Fit(W, H) {
  have(T3);
  const cv = T3.ren.domElement,
    dpr = gfxDpr();
  // (rounded down, as three.js does: rounded up, a view an odd number of pixels wide or high would
  // never match at 1.5 pixels each, and be sized anew for every picture)
  if (cv.width === Math.floor(W * dpr) && cv.height === Math.floor(H * dpr)) return;
  T3.ren.setPixelRatio(dpr);
  T3.ren.setSize(W, H, false);
}
