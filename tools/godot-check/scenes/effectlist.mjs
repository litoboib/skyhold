// Puts every skill of today's tables that has no line yet into the table of effects
// (godot/scenes/effects/effects.json), with nothing filled in: it then keeps today's drawn marks.
// What is filled in stays as it is. After a new skill in js/:   node tools/godot-check/scenes/effectlist.mjs
import fs from 'node:fs';
import { SKILLS, HEAL_SKILLS, DPS_SKILLS, MAGE_SPELLS, TANK_SKILLS } from '../../../js/skills.js';
import { CONSUMABLE } from '../../../js/gear.js';
import { t } from '../../../js/text.js';
const file = new URL('../../../godot/scenes/effects/effects.json', import.meta.url),
  had = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {},
  all = [
    ['c:sweep', t('raid.ab.sweep')],
    ['t:taunt', t('raid.ab.taunt')],
    ['w:wall', t('raid.tag.shieldWall')],
    ['k:bash', t('raid.ab.bash')],
    ['b:bubble', t('raid.ab.bubble')],
    ...Object.entries(TANK_SKILLS).map(([id, k]) => ['r:' + id, k.n]),
    ...Object.entries(HEAL_SKILLS).map(([id, k]) => ['h:' + id, k.n]),
    ...Object.values(MAGE_SPELLS)
      .flat()
      .map(k => ['m:' + k.n, k.n]),
    ...Object.entries(DPS_SKILLS).map(([id, k]) => ['d:' + id, k.n]),
    ...Object.values(SKILLS)
      .flat()
      .map(n => ['s:' + n, n]),
    ...Object.entries(CONSUMABLE).map(([id, k]) => ['p:' + id, k.n]),
    ['h:prayer', 'A healer prays: for as long as it takes'],
    ['a:bolt', 'An ordinary shot of whoever has none of their own'],
    ['a:ember', "A mage's of fire"],
    ['a:frost', "A mage's of water"],
    ['a:stone', "A mage's of earth"],
    ['a:gust', "A mage's of wind"],
    ['a:spark', "A mage's of lightning"],
    ['a:soul', "A necromancer's"],
    ['a:light', "A healer's"],
    ['a:note', "An enhancer's"],
    ['a:thorn', "A sabotager's"],
    ['a:arrow', "An archer's ordinary shot"],
    ['a:slash', 'An ordinary blow with a weapon'],
    ['a:back', 'The same, back from the other side'],
    ['a:hew', 'An axe, a mace or a hammer comes down'],
    ['a:stab', 'A dagger or a spear goes in'],
    ['a:punch', 'A fist lands'],
    ['a:hit', 'Any blow or shot that lands: the sparks'],
    ['a:big', 'The same, for a heavy one'],
    ['a:take', 'Crystals or gear come into the hands of whoever gathers them'],
    ['a:open', 'A chest is opened, or a heap in the Mist'],
    ['a:fall', 'A champion falls: as they lie on the ground'],
    ['g:claw', "A monster's ordinary blow"],
    ['g:cleave', "The ordinary blow of the goblin knight's sword and the warchief's cleaver"],
    ['g:fist', "The troll's ordinary blow"],
    ['g:bolt', "A monster's magic shot"],
    ['g:arrow', "A monster's arrow"],
    ['g:aim', "The goblin archer's aimed shot"],
    ['g:blow', "A captain's or boss's heavy blow (the red circle)"],
    ['g:fuse', "The powder goblin's keg bursts"],
    ['g:chant', "The goblin shaman's chant is finished"],
    ['g:chanting', 'The goblin shaman chants: for as long as it takes'],
    ['g:gather', "A boss's heavy blow is coming: at the weapon or the fists"],
    ['g:snare', "The kobold's snare closes"],
    ['g:fall', 'A killed monster comes down on the ground'],
    ['g:fall-big', 'The same, for a boss or a knight in armour'],
    ['g:gone', 'A fallen monster falls apart into sparks'],
    ['g:gone-boss', 'A fallen boss falls apart into sparks'],
    ['g:campfire', "The party's campfire: one lick of flame, again and again"],
  ],
  out = Object.fromEntries(all.map(([id, name]) => [id, { ...had[id], name }])),
  gone = Object.keys(had).filter(id => !out[id]);
fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
console.log(all.length, 'lines', gone.length ? 'left out: ' + gone : '');
for (const [id, name] of all)
  if (!name || name.startsWith('raid.')) console.log('no name:', id, name);
