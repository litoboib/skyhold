// Monster data: the monster families, which dungeon levels they hold, their elemental
// weaknesses and the relics their bosses drop.
const MON = ['Goblins', 'Wolves', 'Skeletons', 'Orcs', 'Wraiths'];
const MWEAK = {
  Goblins: ['fire', 'earth'],
  Wolves: ['lightning', 'wind'],
  Skeletons: ['earth', 'lightning'],
  Orcs: ['water', 'fire'],
  Wraiths: ['wind', 'water'],
};
const RELICS = [
  ['banner', '🚩', 'Goblin warbanner'],
  ['fang', '🦷', 'Alpha wolf fang'],
  ['crown', '💀', 'Bone crown shard'],
  ['seal', '🔱', 'Warlord seal'],
  ['essence', '👻', 'Wraith essence'],
  ['cog', '⚙️', 'Goblin king’s cog'],
  ['heart', '❤️‍🔥', 'Dire wolf heart'],
  ['lichbone', '🦴', 'Lich bone'],
  ['ruby', '🔴', 'Blood ruby'],
  ['voidcore', '⚫', 'Void core'],
];
// How each kind of monster moves and fights, and how it looks. hp and atk multiply DUNGEON's.
const MONSTER = {
  Goblins: { spd: 70, hp: 1, atk: 1, col: '#6f9e3a', boss: 'Goblin warchief' },
  Wolves: { spd: 105, hp: 0.8, atk: 1.1, cd: 0.9, col: '#8b8d96', boss: 'Alpha wolf' },
  Skeletons: { spd: 55, hp: 1.15, atk: 0.95, cd: 1.2, col: '#ddd6c4', boss: 'Bone lord' },
  Orcs: { spd: 65, hp: 1.3, atk: 1.15, cd: 1.3, col: '#4f6b3a', boss: 'Orc chieftain' },
  Wraiths: { spd: 85, hp: 0.9, atk: 1.25, col: '#9aa7d8', boss: 'Wraith queen' },
};
