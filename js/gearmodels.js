// Which 3D model an item has (js/packs.js), and how it is worn: one line for each kind of gear won
// only from goblins (`drop: 0` in js/gear.js). Only to be seen. js/wornmodels.js puts them on a
// champion and shows them large in the inventory.
/**
 * on: where it goes: in the hand it is equipped in, a bow in the left, on the arm (a shield), or on a part of the body;
 * like: the usual piece (js/regalia.js, js/town3dfig.js) shown until it has a model, or until that has
 * been downloaded;
 * pack: its model, standing upright; without one the usual piece stays;
 * tall: its height on a champion who is 1.8 tall;
 * grip: the point of it that lies in the hand (on a body: at the bone), to the side and up from the
 * middle of its foot, as shares of its height;
 * turn: how far it is turned round its own height, in quarter turns (a blade's edge goes down, a
 * bow's back away from the archer); show: the same for the large view;
 * string: a bow's: how far beside the hand, as a share of its height (no model has one).
 * @typedef {{ on: 'hand' | 'bow' | 'arm' | 'head' | 'shoulders' | 'neck', like: string, pack?: string,
 *   tall?: number, grip?: [number, number], turn?: number, show?: number,
 *   string?: number }} GearModel
 */
/** @type {Record<string, GearModel>} */
export const GEAR3D = {
  goblin_dagger: { on: 'hand', like: 'dagger', pack: 'goblin-dagger', tall: 0.54, grip: [0, 0.2], turn: 1 }, // prettier-ignore
  goblin_sword: { on: 'hand', like: 'sword', pack: 'goblin-sword', tall: 0.98, grip: [0, 0.17], turn: 1 }, // prettier-ignore
  goblin_bow: { on: 'bow', like: 'shortbow', pack: 'goblin-bow', tall: 1.15, grip: [-0.08, 0.5], turn: -1, string: 0.18 }, // prettier-ignore
  goblin_shield: { on: 'arm', like: 'shield', pack: 'goblin-shield', tall: 0.9, grip: [0, 0.5] },
  chief_cleaver: { on: 'hand', like: 'greataxe', pack: 'goblin-cleaver', tall: 1.5, grip: [-0.07, 0.25], turn: 1 }, // prettier-ignore
  // Their models are still to come: add pack, tall and grip.
  spiked_club: { on: 'hand', like: 'mace' },
  shaman_staff: { on: 'hand', like: 'staff' },
  troll_maul: { on: 'hand', like: 'warhammer' },
  ragged_hood: { on: 'head', like: 'leather_cap' },
  blast_mask: { on: 'head', like: 'leather_cap' },
  chief_helm: { on: 'head', like: 'great_helm' },
  chief_pauldrons: { on: 'shoulders', like: 'plate_pauldrons' },
  ragged_wrap: { on: 'shoulders', like: 'leather_mantle' },
  powder_guard: { on: 'shoulders', like: 'chain_pauldrons' },
  tooth_necklace: { on: 'neck', like: 'teeth' },
};
/** The kind of gear an item is drawn as when its own model is not there. */
export const drawnAs = (/** @type {any} */ it) => GEAR3D[it?.b]?.like || it?.b || it?.k || '';
/** The model an item has, or ''. */
export const packOf = (/** @type {any} */ it) => GEAR3D[it?.b]?.pack || '';
