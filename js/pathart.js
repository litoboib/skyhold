// Pictures of the skills of a Guardian's three paths (js/pathtables.js), for the battle buttons and the
// Skills page: small SVGs as in js/skillart.js, which shows them. Each in a box 64 by 64. Stand-ins
// until painted ones come.
import { fold, gem, p, shine } from './itemart.js';
import { at, band, round } from './skillart.js';

// Shapes used more than once, their middle at 0 0 (a blade: its hand guard).
const SHIELD = 'M-20 -22C-8 -19 8 -19 20 -22V2C20 15 10 23 0 28C-10 23 -20 15 -20 2z',
  BLADE = 'M-5 0V-36L0 -46L5 -36V0z',
  COFFIN = 'M-9 -28H9L16 -12L9 28H-9L-16 -12z',
  BELL =
    'M0 -24C12 -24 14 -14 15 -2C16 6 18 9 22 12V17H-22V12C-18 9 -16 6 -15 -2C-14 -14 -12 -24 0 -24z',
  STONE = 'M-8 10V-5C-8 -15 8 -15 8 -5V10z',
  WISP = 'M0 12C-9 12 -11 2 -4 -5C0 -9 0 -13 -2 -18C8 -13 13 0 8 8C6 11 3 12 0 12z';
const shield = (mark = 'M-3 -13h6v9h9v6h-9v13h-6v-13h-9v-6h9z') =>
    p(SHIELD) + shine('M-15 -16V2c0 7 3 12 8 16', 2.4) + p(mark, 'b'),
  sword = p(BLADE) + fold('M0 -38V-3', 1.6) + p('M-12 0h24v5h-24z', 'b') + p('M-3 5h6v12h-6z', 'c'),
  coffin =
    p(COFFIN) + shine('M-11 -12L-6 -24', 2.2) + p('M-2 -18h4v7h6v4h-6v20h-4v-20h-6v-4h6z', 'b');
const STAR = 'M0 -22l5 13 13-7-7 13 13 5-13 5 7 13-13-7-5 13-5-13-13 7 7-13-13-5 13-5-7-13 13 7z',
  TURN = 'M32 6a26 26 0 0 1 26 26M32 58a26 26 0 0 1-26-26';

/** @type {Record<string, [string[], () => string]>} */
export const PATH_DRAW = {
  // ---------- Vanguard ----------
  // Shielded Strike: a sword out from behind the shield.
  'p:vanguard_shielded_strike': [
    ['steel', 'gold', 'leather'],
    () => at(38, 42, 40, 1.02)(sword) + at(24, 34, -6, 0.98)(shield()),
  ],
  // Commanding Roar: a war horn sounding.
  'p:vanguard_commanding_roar': [
    ['gold', 'bone', 'dawn'],
    () =>
      band('M46 10C54 14 58 20 58 28M42 18c5 2 8 6 8 11', 4, 'c') +
      p('M40 12C36 36 24 46 6 44L4 52C28 60 50 44 54 20z', 'b') +
      p('M36 10l22 10-3 6-22-10z') +
      p('M14 43l3 13-6 0-4-12zM28 38l7 12-6 4-7-12z') +
      shine('M38 20C34 34 26 42 14 45', 2.2),
  ],
  // Crushing Bash: the shield driven into something that bursts.
  'p:vanguard_crushing_bash': [
    ['steel', 'gold', 'dawn'],
    () => at(43, 23, 10, 0.92)(p(STAR, 'c')) + at(26, 36, 28, 0.98)(shield()),
  ],
  // Whirlwind Slash: a blade going all the way round.
  'p:vanguard_whirlwind_slash': [
    ['steel', 'gold', 'dawn'],
    () => band(TURN, 7, 'c') + at(26, 40, 45, 0.92)(sword),
  ],
  // Iron Fortress: a tower.
  'p:vanguard_iron_fortress': [
    ['steel', 'gold', 'shadow'],
    () =>
      p('M10 6h9v7h8V6h10v7h8V6h9v20l-6 5v27H16V31l-6-5z') +
      fold('M16 31h32M16 40h32M16 49h32M26 31v9M38 31v9M21 40v9M43 40v9', 1.6) +
      shine('M13 10v14', 2.4) +
      p('M26 58V46a6 6 0 0 1 12 0v12z', 'c') +
      p('M22 19h20v5H22z', 'b'),
  ],
  // Unbreakable: an anvil nothing marks.
  'p:vanguard_unbreakable': [
    ['steel', 'gold', 'dawn'],
    () =>
      band('M32 2v10M14 6l6 9M50 6l-6 9', 4.5, 'c') +
      p('M2 22h16v-3h44v9C54 30 46 33 42 40v6h8v12H14V46h8v-6C20 32 12 30 2 22z') +
      shine('M20 23h38', 2.4) +
      p('M14 51h36v7H14z', 'b'),
  ],
  // Sentry Cut: a sword raised over a wall.
  'p:vanguard_sentry_cut': [
    ['steel', 'gold', 'stone'],
    () =>
      at(32, 46, 0, 0.94)(sword) +
      p('M2 42h12v6h10v-6h16v6h10v-6h12v18H2z', 'c') +
      fold('M2 53h60M14 53v7M32 48v5M50 53v7', 1.6),
  ],
  // Shield Rush: the shield flying forward.
  'p:vanguard_shield_rush': [
    ['steel', 'gold', 'dawn'],
    () => band('M2 18h18M0 32h16M4 46h16', 5, 'c') + at(40, 31, 12, 1.02)(shield()),
  ],
  // Hold the Line: three shields side by side.
  'p:vanguard_hold_the_line': [
    ['steel', 'gold', 'dawn'],
    () =>
      band('M4 14C18 2 46 2 60 14', 5, 'c') +
      at(13, 38, -6, 0.62)(shield()) +
      at(51, 38, 6, 0.62)(shield()) +
      at(32, 36, 0, 0.82)(shield()),
  ],
  // ---------- Revenant ----------
  // Runeblade Strike: a broad dark blade, its runes alight.
  'p:revenant_runeblade_strike': [
    ['blood', 'steel', 'bone'],
    () =>
      at(
        18,
        48,
        42,
        1.12,
      )(
        p('M-8 0V-36L0 -50L8 -36V0z', 'b') +
          p('M-2 -8l4 4-4 4zM-2 -20l4 4-4 4zM-2 -32l4 4-4 4z') +
          shine('M-5 -34V-4', 2) +
          p('M-15 -3L0 2L15 -3V4L0 8L-15 4z') +
          p('M-3 7h6v11h-6z', 'c'),
      ),
  ],
  // Death Grip: a hand of bone that closes.
  'p:revenant_death_grip': [
    ['blood', 'bone', 'shadow'],
    () =>
      p('M32 4a28 28 0 1 1 0 56a28 28 0 1 1 0-56z', 'c') +
      band('M16 40V22M25 36V13M35 36V11M44 38V16M50 46L56 34', 6.5, 'b') +
      p('M12 38C22 32 40 32 50 38C54 48 46 60 32 60C18 60 10 50 12 38z', 'b') +
      p('M32 40c6 6 8 9 8 12a8 7 0 0 1-16 0c0-3 2-6 8-12z') +
      fold('M13 30h6M22 25h6M32 23h6M41 27h6', 1.8),
  ],
  // Blood Strike: a blade that has drawn blood.
  'p:revenant_blood_strike': [
    ['blood', 'steel', 'leather'],
    () =>
      at(20, 44, 45, 1)(p(BLADE, 'b') + p('M-12 0h24v5h-24z') + p('M-3 5h6v12h-6z', 'c')) +
      p('M46 24c7 9 11 14 11 21a11 11 0 0 1-22 0c0-7 4-12 11-21z') +
      shine('M39 46c0 4 2 6 5 7', 2.6),
  ],
  // Soul Cleave: a wide cut with something pale coming away in it.
  'p:revenant_soul_cleave': [
    ['blood', 'ice', 'steel'],
    () =>
      p('M4 40C0 14 26 -2 58 8C40 10 22 22 22 46C22 54 10 54 4 40z') +
      shine('M9 36C10 20 22 11 38 9', 2.6) +
      at(42, 42, 12, 1.15)(p(WISP, 'b') + shine('M-4 4c0-4 3-6 5-9', 2)),
  ],
  // Bone Armor: ribs worn as mail.
  'p:revenant_bone_armor': [
    ['bone', 'blood', 'shadow'],
    () =>
      p('M12 6h40l8 14-6 36H10L4 20z', 'c') +
      band('M28 16C18 16 12 20 12 28M36 16c10 0 16 4 16 12', 5) +
      band('M28 28C20 28 15 32 15 40M36 28c8 0 13 4 13 12', 5) +
      band('M28 40C22 40 18 43 18 50M36 40c6 0 10 3 10 10', 5) +
      p('M28 8h8v44l-4 6-4-6z') +
      gem(32, 17, 4),
  ],
  // Refuse Death: a skull that will not stay down.
  'p:revenant_refuse_death': [
    ['blood', 'bone', 'light'],
    () =>
      round([-50, -25, 0, 25, 50], p('M29 14L32 0l3 14z', 'c')) +
      p('M32 12c-14 0-22 9-22 20c0 7 3 11 8 14v12h28V46c5-3 8-7 8-14C54 21 46 12 32 12z', 'b') +
      p('M22 27l9 4-3 8-9-3zM42 27l-9 4 3 8 9-3z') +
      fold('M26 49v9M32 49v9M38 49v9', 2.2) +
      shine('M15 30c1-7 6-12 13-13', 2.4),
  ],
  // Quick Draw: two cuts, one after the other.
  'p:revenant_quick_draw': [
    ['blood', 'steel', 'leather'],
    () =>
      p('M4 34C10 14 28 4 50 6C32 12 20 22 14 40z') +
      p('M12 52C20 30 38 20 62 22C42 28 30 38 24 58z', 'b') +
      shine('M10 30C16 18 26 11 38 9M19 50C26 36 36 29 50 26', 2.2),
  ],
  // Grave Step: a boot leaving smoke and a grave behind.
  'p:revenant_grave_step': [
    ['shadow', 'blood', 'stone'],
    () =>
      at(14, 44, -8, 1.15)(p(STONE, 'c') + fold('M-4 -4h8M-3 2h6', 1.8)) +
      band('M22 14h12M18 24h12', 4.5) +
      p('M38 6h16v28c4 4 8 8 8 16H28V40c8 0 10-4 10-10z') +
      p('M28 48h34v8H28z', 'b') +
      shine('M42 10v18', 2.2),
  ],
  // Reaping Wheel: a scythe turning.
  'p:revenant_reaping_wheel': [
    ['steel', 'blood', 'wood'],
    () =>
      band(TURN, 6, 'b') +
      p('M42 12l5 4L20 58l-5-4z', 'c') +
      p('M48 18C38 4 20 4 8 20C22 14 34 16 42 26z') +
      shine('M16 14c8-5 18-5 25 2', 2.2),
  ],
  // ---------- Gravewarden ----------
  // Executioner's Hammer.
  'p:gravewarden_executioners_hammer': [
    ['stone', 'gold', 'wood'],
    () =>
      at(
        32,
        32,
        38,
        1.05,
      )(
        p('M-3 -12h6v42h-6z', 'c') +
          p('M-21 -27h42v20h-42z') +
          p('M-24 -29h7v24h-7zM17 -29h7v24h-7z', 'b') +
          shine('M-13 -23h26', 2.4) +
          p('M0 -23l5 6-5 6-5-6z', 'b'),
      ),
  ],
  // Funeral Bell.
  'p:gravewarden_funeral_bell': [
    ['gold', 'shadow', 'wood'],
    () =>
      band('M6 22C2 30 2 38 6 46M58 22c4 8 4 16 0 24', 4, 'b') +
      p('M32 47a7 7 0 1 1 0 14a7 7 0 1 1 0-14z', 'c') +
      p('M27 6a5 5 0 0 1 10 0v6H27z', 'c') +
      at(32, 34, 0, 1)(p(BELL) + fold('M-15 5h30', 2) + shine('M-9 -12c-2 5-2 9-3 14', 2.8)),
  ],
  // Coffin Slam: the coffin brought down, the ground cracking.
  'p:gravewarden_coffin_slam': [
    ['wood', 'gold', 'dawn'],
    () => band('M4 60l10-8 8 6 12-8 10 8 14-6', 4.5, 'c') + at(34, 28, 32, 0.94)(coffin),
  ],
  // Soul Harvest: souls going into a lantern.
  'p:gravewarden_soul_harvest': [
    ['ice', 'gold', 'shadow'],
    () =>
      at(12, 26, 30, 0.95)(p(WISP)) +
      at(53, 24, -30, 0.95)(p(WISP)) +
      p('M24 24h16l5 8v20l-5 6H24l-5-6V32z', 'c') +
      at(32, 45, 0, 0.75)(p(WISP)) +
      p('M20 22h24v5H20zM20 56h24v5H20z', 'b') +
      band('M24 21C24 4 40 4 40 21', 3.5, 'b'),
  ],
  // Burial Shroud: a hood and cloak drawn close, nobody's face in it.
  'p:gravewarden_burial_shroud': [
    ['robe', 'gold', 'shadow'],
    () =>
      p('M32 3C18 5 13 17 13 28L4 60h56l-9-32C51 17 46 5 32 3z') +
      p('M32 13c-8 0-11 8-10 16c1 7 5 11 10 13c5-2 9-6 10-13c1-8-2-16-10-16z', 'c') +
      fold('M22 34L16 58M42 34l6 24M32 46v13', 2) +
      shine('M18 24c1-8 5-13 11-15', 2.4) +
      p('M27 42h10l-5 7z', 'b'),
  ],
  // Open the Coffin: the lid off, and light out of it.
  'p:gravewarden_open_the_coffin': [
    ['wood', 'light', 'gold'],
    () =>
      round([-60, -30, 0, 30, 60], p('M27 22L32 0l5 22z', 'b')) +
      at(26, 34, 0, 0.98)(p(COFFIN) + p('M-6 -23H6L11 -11L6 23H-6L-11 -11z', 'b')) +
      at(47, 38, 20, 0.86)(coffin),
  ],
  // Knell: a small bell, struck.
  'p:gravewarden_knell': [
    ['gold', 'stone', 'wood'],
    () =>
      at(24, 40, -14, 0.92)(p(BELL) + shine('M-9 -12c-2 5-2 9-3 14', 2.8)) +
      at(46, 22, 40, 0.8)(p('M-3 -4h6v36h-6z', 'c') + p('M-14 -16h28v14h-28z', 'b')) +
      band('M34 8l-4-6M26 10l-7-4', 3.5),
  ],
  // Pallbearer's Hook, on its chain.
  'p:gravewarden_pallbearers_hook': [
    ['steel', 'gold', 'leather'],
    () =>
      band('M4 8a5 5 0 1 1 10 8a5 5 0 1 1-10-8M14 18a5 5 0 1 1 10 8a5 5 0 1 1-10-8', 3.5, 'b') +
      p('M22 22l7-6 9 11C50 24 62 34 58 48C54 62 34 64 28 50L38 47c3 7 11 6 12 0c1-7-7-11-15-7z') +
      p('M28 50l-8-9 18 1z') +
      shine('M42 31c8 1 12 7 11 14', 2.4),
  ],
  // Grave Circle: graves all round.
  'p:gravewarden_grave_circle': [
    ['stone', 'shadow', 'ice'],
    () =>
      p('M32 20a29 20 0 1 1 0 40a29 20 0 1 1 0-40z', 'b') +
      p('M32 30a16 10 0 1 1 0 20a16 10 0 1 1 0-20z', 'c') +
      at(32, 16, 0, 1.05)(p(STONE) + fold('M0 -8v10M-4 -4h8', 2)) +
      at(10, 30, -8, 0.95)(p(STONE)) +
      at(54, 30, 8, 0.95)(p(STONE)) +
      at(20, 50, -4, 1.05)(p(STONE)) +
      at(44, 50, 4, 1.05)(p(STONE)),
  ],
};
