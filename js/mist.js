import { previewLoad, loadInfo } from './pack.js';
import { t } from './text.js';
import { prepareFoes, tickFoes } from './mistfoes.js';
// Short level-one expeditions use the battle clock, including pause and speed controls.
export const MIST_SECONDS = 90;
const MEAL_SECONDS = 25;
export function expeditionPlan(size, options) {
  const duration = options?.duration === 180 ? 180 : MIST_SECONDS;
  const kits = [1, 2, 3].includes(options?.kits) ? options.kits : 0;
  const lantern = options?.lantern === true;
  const region = options?.region === 'frost' ? 'frost' : 'woods';
  return {
    duration,
    kits,
    lantern,
    region,
    food: Math.floor(duration / MEAL_SECONDS) * size,
    frame: options?.frame === true,
    timber: kits * 2 + (options?.frame === true ? 3 : 0),
    cost: lantern ? 2 : 0,
  };
}
export function shortage(s, p) {
  if (!(s.res.food >= p.food)) return t('map.mist.needFood');
  if (!(s.res.wood >= p.timber)) return t('map.mist.needWood');
  if (!((s.manaCrystals || 0) >= p.cost)) return t('map.mist.needCrystals');
  const bag = previewLoad(s, p);
  if (bag.weight > bag.capacity) return t('field.over');
  return '';
}
export const TOWER_COST = { wood: 6, crystals: 4 };
export function canBuildTower(s) {
  return (
    !s.watchtower && s.res.wood >= TOWER_COST.wood && (s.manaCrystals || 0) >= TOWER_COST.crystals
  );
}
// Food is packed once at departure. Meals do not restore health or mana.
export function mistMeals(r, dt = 0) {
  if (r.map.divide && r.lead) {
    const frost = r.lead.x >= r.map.divide;
    r.mist.region = frost ? 'frost' : 'woods';
    r.mon = frost ? 'Frostborn' : 'Thornbound';
    const phase = r.t % 60;
    r.mist.weather = phase >= 18 && phase < 38 ? (frost ? 'Blizzard' : 'Rain') : 'Clear';
  }
  if (r.mist.region) tickFoes(r, dt);
  const m = r.mist;
  while (r.t >= m.nextMeal) {
    m.rations = Math.max(0, m.rations - r.units.length);
    m.nextMeal += MEAL_SECONDS;
  }
  m.hunger = Math.floor((100 * (r.t - m.nextMeal + MEAL_SECONDS)) / MEAL_SECONDS);
}
const band = (map, point) => Math.min(3, Math.max(0, Math.floor((map.h - point.y) / (map.h / 4))));
export function prepareMist(r, plan) {
  r.mist = {
    ...plan,
    crystals: 0,
    wood: 0,
    stone: 0,
    hunt: 8,
    warned: 0,
    gear: [],
    rations: plan.food,
    hunger: 0,
    nextMeal: MEAL_SECONDS,
  };
  for (const g of r.gobs) {
    const depth = band(r.map, r.map.camps[g.camp]);
    g.crystals = 1 + depth;
    g.hp = g.max = Math.ceil(g.max * [0.65, 1, 1.5, 2.2][depth]);
    g.atk *= [0.65, 1, 1.4, 1.9][depth];
  }
  // Place a cache on the road through each camp, visible on the exploration map.
  r.map.chests = r.map.camps.map(k => ({ x: k.x, y: k.y + 65, open: false }));
  for (const region of ['woods', 'frost']) {
    const here = p => p.x >= r.map.divide === (region === 'frost');
    const camps = r.map.camps.filter(here);
    const local = {
      map: { camps },
      mist: { region },
      gobs: r.gobs.filter(g => camps.includes(r.map.camps[g.camp])),
    };
    prepareFoes(local);
    if (region === plan.region) {
      r.mon = region === 'woods' ? 'Thornbound' : 'Frostborn';
      r.mist.bossIndex = r.gobs.indexOf(local.gobs.find(g => g.boss));
    }
  }
}
export function gatherMist(r, c) {
  const n = band(r.map, c) + 1;
  const frost = r.map.divide ? c.x >= r.map.divide : r.mist.region === 'frost';
  const total = 5 * n;
  const room = loadInfo(r).free;
  // Keep uncollected materials at the site, including after a reload.
  c.leftWood ??= (frost ? 1 : 3) * n;
  c.leftStone ??= total - c.leftWood;
  const wood = Math.min(room, c.leftWood),
    stone = Math.min(room - wood, c.leftStone);
  c.leftWood -= wood;
  c.leftStone -= stone;
  c.open = !(c.leftWood + c.leftStone);
  if (!c.open) c.blocked = true;
  if (!wood && !stone) return t('field.full');
  r.mist.wood += wood;
  r.mist.stone += stone;
  return t('raid.mist.gathered', { wood, stone });
}
export function mistStatus(r) {
  const m = r.mist,
    left = Math.max(0, Math.ceil((m.duration || MIST_SECONDS) - r.t));
  const depth = band(r.map, r.lead || r.units[0]);
  return { left, rank: depth + 1, ...m };
}
