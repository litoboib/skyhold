// Appearance is optional. Never mutate shared geometry or a shared material.
import { t } from './text.js';
import { vpick } from './core.js';
import { showDlg } from './dom.js';
const hex = {
  hair: ['', '#39201a', '#77402d', '#c85927', '#f5bd68', '#e7e6e2', '#22203e', '#c66080'],
  dye: ['', '#17c8bf', '#467bff', '#ad63e3', '#e93354', '#50ab57', '#ffc549', '#fff1d7'],
  trim: ['', '#ffce60', '#d9e5fe', '#ef815f', '#6edcaf', '#78baff', '#cf9afe', '#343048'],
  skin: ['', '#cd9677', '#965f49', '#633b32', '#ffcfac'],
};
// Keep the first seven digits stable for existing champions and cached portraits.
const originalParts = ['cut', 'face', 'build', 'frame', 'hair', 'dye', 'skin'];
const choices = {
  cut: 7,
  face: 4,
  build: 4,
  frame: 3,
  hair: hex.hair.length,
  dye: hex.dye.length,
  skin: hex.skin.length,
  trim: hex.trim.length,
  hideHead: 2,
};
// The wording families, one per part (written out so the wording check sees them used).
const NAMES = {
  cut: 'look.cut.',
  face: 'look.face.',
  build: 'look.build.',
  frame: 'look.frame.',
  hair: 'look.hair.',
  dye: 'look.dye.',
  skin: 'look.skin.',
  trim: 'look.trim.',
  hideHead: 'look.hideHead.',
};
export function lookIndex(c, k) {
  const n = c?.look?.[k];
  return Number.isInteger(n) && n >= 0 && n < choices[k] ? n : 0;
}
export const lookColor = (c, k) => hex[k]?.[lookIndex(c, k)] || '';
export function lookKey(c) {
  if (!c?.look) return '0000000';
  const base = originalParts.map(k => lookIndex(c, k)).join('');
  const trim = lookIndex(c, 'trim'),
    hideHead = lookIndex(c, 'hideHead');
  return trim || hideHead ? base + trim + hideHead : base;
}
export const defaultLook = c => lookKey(c) === '0000000';
// The downloaded model has its own skin, outfit and hair, but supports all four builds.
const rigParts = Object.keys(choices).filter(k => k !== 'build');
export const rigCompatible = c => !c?.look || rigParts.every(k => !lookIndex(c, k));
export const lookBody = c => ['', 'q-male-peasant', 'q-female-peasant'][lookIndex(c, 'frame')];

function reshape(x, face) {
  const id = x.skeleton.bones.findIndex(b => b.name === 'Head');
  if (id < 0) return;
  const geo = x.geometry.clone(),
    { position: p, skinIndex: b, skinWeight: w } = geo.attributes;
  // Quantized model coordinates are decoded by the bind matrices.
  const local = x.skeleton.boneInverses[id],
    back = local.clone().invert();
  const v = new THREE.Vector3(),
    out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (b.getX(i) === id && w.getX(i) > 0.5) {
      v.applyMatrix4(local);
      const jaw = Math.max(0, Math.min(1, (0.12 - v.y) / 0.13));
      if (face === 1) {
        v.x *= 1 + 0.2 * jaw;
        v.y += 0.019 * jaw;
      }
      if (face === 2) {
        v.x *= 1 - 0.16 * jaw;
        v.y -= 0.018 * jaw;
        v.z += 0.008 * jaw;
      }
      if (face === 3) {
        v.x *= 1 + 0.32 * jaw;
        v.z += 0.006 * jaw;
      }
      v.applyMatrix4(back);
    }
    v.toArray(out, i * 3);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  x.geometry = geo;
}
function haircut(head, cut, col) {
  const shapes = [];
  function lock(x, y, z, a, b, d, tilt = 0) {
    const g = new THREE.SphereGeometry(1, 10, 7);
    g.scale(a, b, d);
    g.rotateZ(tilt);
    g.translate(x, y, z);
    shapes.push(g);
  }
  lock(0, 0.166, -0.014, 0.103, 0.072, 0.119);
  lock(0, 0.095, -0.07, 0.096, 0.096, 0.055);
  for (const s of [-1, 1]) lock(s * 0.081, 0.134, -0.012, 0.021, 0.054, 0.067);
  if (cut === 2) {
    lock(-0.026, 0.17, 0.065, 0.095, 0.041, 0.057, 0.4);
    lock(0.064, 0.16, 0.055, 0.052, 0.032, 0.048, -0.65);
    lock(-0.086, 0.105, 0.04, 0.023, 0.073, 0.025, 0.17);
  } else if (cut === 3) {
    lock(0, 0.236, -0.076, 0.064, 0.061, 0.064);
    lock(0, 0.207, -0.072, 0.046, 0.035, 0.049);
  } else if (cut === 4) {
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++)
        lock(
          s * (0.079 + 0.01 * Math.sin(i * 2)),
          0.09 - i * 0.035,
          -0.064 - i * 0.006,
          0.03 - i * 0.0015,
          0.034,
          0.033,
        );
  } else if (cut === 5) {
    for (let i = 0; i < 8; i++)
      lock(
        0,
        0.193 + 0.052 * Math.sin(i * 0.53) - 0.004 * i,
        0.092 - 0.032 * i,
        0.03,
        0.071,
        0.032,
      );
  }
  const geo = THREE.mergeGeometries(shapes);
  shapes.forEach(g => g.dispose());
  if (geo) {
    const hair = new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({ color: col, flatShading: true }),
    );
    hair.castShadow = true;
    head.add(hair);
  }
}
export function fitLook(o, c) {
  if (!c?.look) return;
  const head = o.getObjectByName('Head');
  if (!head) return;
  const cut = lookIndex(c, 'cut'),
    face = lookIndex(c, 'face'),
    hair = lookColor(c, 'hair'),
    dye = lookColor(c, 'dye'),
    skin = lookColor(c, 'skin');
  o.traverse(x => {
    if (!x.isSkinnedMesh) return;
    const locks = /Hair/.test(x.name),
      body = /Superhero/.test(x.name);
    if (locks && cut) x.visible = false;
    if (body && face) reshape(x, face);
    const tint = locks
      ? hair
      : body
        ? skin
        : x.name === 'MI_Shirt' || x.name === 'Skyhold_Elf'
          ? dye
          : '';
    if (tint) {
      const mat = x.material.clone();
      mat.color.set(tint).multiplyScalar(body ? 1 : locks ? 1.4 : 2.5);
      x.material = mat;
    }
  });
  if (cut && cut !== 6) haircut(head, cut, hair || '#5c3526');
  applyBuild(o, c);
}
export function applyBuild(o, c) {
  const build = lookIndex(c, 'build');
  if (build) {
    const group = new THREE.Group();
    group.add(...o.children.slice());
    o.add(group);
    const [x, y, z] = [
      [1, 1, 1],
      [0.84, 1.07, 0.88],
      [1.16, 0.89, 1.14],
      [1.25, 1.04, 1.17],
    ][build];
    group.scale.set(x, y, z);
  }
}

export function editLook(
  champion,
  creating,
  { figMount, figWhenReady, save, draw, allC, hasRig = _c => false, flatFace },
) {
  if (!champion || document.getElementById('atelier')) return;
  const draft = { ...champion, hero: creating || champion.hero, look: { ...champion.look } };
  const tabs = {
    Hair: ['cut', 'hair'],
    Face: ['face', 'skin'],
    Build: ['frame', 'build'],
    Outfit: ['dye', 'trim', 'hideHead'],
  };
  const label = k => t('look.part.' + k),
    named = (k, n) => t(NAMES[k] + n);
  let tab = 'Hair',
    zoom = true;
  const el = document.createElement('dialog');
  el.id = 'atelier';
  el.setAttribute('aria-label', t('look.title'));
  el.innerHTML = `<header><div><small>${t('look.kicker')}</small><strong></strong></div><button data-do="cancel" aria-label="${t('look.cancel')}">✕</button></header>
    <div class="mirror zoom"><div class="stage"></div><button data-do="shuffle">${t('look.shuffle')}</button><button data-do="zoom">${t('look.full')}</button></div>
    <nav></nav><div class="options"></div><div class="rig-note" aria-live="polite"></div>
    <div class="err" role="status"></div><footer><button data-do="reset">${t('look.reset')}</button><button data-do="cancel">${t('look.cancel')}</button><button class="apply" data-do="apply">${t('look.apply')}</button></footer>`;
  const get = k => /** @type {HTMLElement} */ (el.querySelector(k));
  get('strong').textContent = champion.name || t('look.newHero');
  document.body.append(el);
  showDlg(el);
  const stage = get('.stage');
  function preview() {
    if (!el.open) return;
    get('.rig-note').textContent = hasRig(champion)
      ? t(rigCompatible(draft) ? 'look.rigOriginal' : 'look.rigStandard')
      : '';
    if (!figMount(stage, draft)) {
      const face = flatFace(draft, true);
      if (face) stage.innerHTML = `<img src="${face}" alt="">`;
      else stage.textContent = t('look.no3d');
      if (!stage.dataset.wait) {
        stage.dataset.wait = '1';
        figWhenReady(preview);
      }
    } else if (stage.firstChild?.nodeType === 3) stage.firstChild.remove();
  }
  function paint() {
    get('nav').innerHTML = Object.keys(tabs)
      .map(
        k => `<button data-tab="${k}" aria-pressed="${tab === k}">${t('look.tab.' + k)}</button>`,
      )
      .join('');
    get('.mirror').classList.toggle('zoom', zoom);
    get('[data-do=zoom]').textContent = t(zoom ? 'look.full' : 'look.close');
    get('[data-do=shuffle]').title = t('look.shuffleTab', { tab: t('look.tab.' + tab) });
    get('.options').innerHTML =
      tabs[tab]
        .map(k => {
          const current = lookIndex(draft, k);
          if (k === 'hideHead') {
            return `<div class="head-option"><span>${label(k)}</span><div role="group" aria-label="${label(k)}">${[0, 1].map(n => `<button data-key="hideHead" data-n="${n}" aria-pressed="${current === n}">${named(k, n)}</button>`).join('')}</div></div>`;
          }
          return `<div class="dye-label">${label(k)}<span>${named(k, current)}</span></div><div class="rack">${Array.from(
            { length: choices[k] },
            (_, n) => named(k, n),
          )
            .map(
              (name, n) =>
                `<button data-key="${k}" data-n="${n}" title="${name}" aria-label="${label(k)} · ${name}" aria-pressed="${current === n}" ${hex[k] ? 'class="sw" style="--tone:' + (hex[k][n] || 'linear-gradient(135deg,#324956 46%,#eed291 47% 53%,#324956 54%)') + '"' : ''}>${hex[k] ? '' : name}</button>`,
            )
            .join('')}</div>`;
        })
        .join('') + (tab === 'Outfit' ? `<small>${t('look.outfitNote')}</small>` : '');
    preview();
  }
  el.onclick = e => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!b) return;
    const { tab: next, key, n, do: action } = b.dataset;
    if (action === 'cancel') return el.close();
    if (action === 'apply') {
      if (!creating && !allC().includes(champion)) return el.close();
      const old = champion.look;
      if (defaultLook(draft)) delete champion.look;
      else champion.look = { ...draft.look };
      if (!creating && !save()) {
        if (old) champion.look = old;
        else delete champion.look;
        get('.err').textContent = t('look.saveFail');
        return;
      }
      return el.close();
    }
    if (next) {
      tab = next;
      zoom = tab === 'Hair' || tab === 'Face';
    }
    if (key) draft.look[key] = Number(n);
    if (action === 'zoom') zoom = !zoom;
    if (action === 'reset') draft.look = {};
    if (action === 'shuffle') {
      // Change only the visible tab. A cosmetic roll must never advance combat's random stream.
      const parts = tabs[tab],
        before = lookKey(draft);
      for (const part of parts) draft.look[part] = vpick([...Array(choices[part]).keys()]);
      if (lookKey(draft) === before) {
        const first = parts[0];
        draft.look[first] = (draft.look[first] + 1) % choices[first];
      }
    }
    paint();
    if (next) get('.options').scrollTop = 0; // another tab's choices show from their first row
    if (key) get('[data-key="' + key + '"][data-n="' + n + '"]').focus({ preventScroll: true });
    if (next) get('[data-tab="' + tab + '"]').focus({ preventScroll: true });
  };
  el.onclose = () => {
    el.remove();
    if (!creating) draw();
  };
  const resize = new ResizeObserver(preview);
  resize.observe(/** @type {any} */ (stage));
  el.addEventListener('close', () => resize.disconnect(), { once: true });
  paint();
}
