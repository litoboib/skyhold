// Data: the skills each class of damage dealer has of its own (docs/proposals/FIGHTS_NEXT.md,
// section 3), added to DPS_SKILLS in js/skills.js. What they do: js/classskills.js; how they look:
// js/classskillsfx.js; their pictures: js/classskillart.js.
//   spin:   hits everything within `range` for pow x attack once a second for `dur` seconds, on the move
//   rush:   runs at a monster up to `reach` away, hits it for pow x attack and pushes it `push` back
//   grit:   takes the share `less` off all damage for `dur` seconds
//   finish: pow x attack to one monster, or `big` x to one below the share `below` of its health
//   pin:    pow x attack, and the monster cannot walk for `dur` seconds
//   line:   pow x attack to every monster in a straight line, `wide` to either side of it
//   rain:   pow x attack once a second for `dur` seconds to all within `range` of one spot
//   blink:  jumps up to `reach` away, to where the fewest monsters are
//   repel:  pow x attack to all within `range`, and pushes them `push` back
//   raise:  the nearest fallen monster within `reach` gets up and fights for the party
//   bones:  one of the necromancer's dead bursts: pow x attack to all within `range` of it
//   hands:  monsters within `range` of one spot walk at the share `pace` of their speed
//   touch:  one monster deals the share `less` less damage for `dur` seconds
/** @type {Record<string, any>} */
export const CLASS_SKILLS = {
  charge: {
    n: 'Shoulder Charge',
    type: 'rush',
    aim: 'one',
    for: ['Brawler'],
    mp: 25,
    cd: 10,
    pow: 1.6,
    reach: 220,
    push: 45,
    d: 'Runs at a monster and knocks it back.',
  },
  grit: {
    n: 'Grit',
    type: 'grit',
    for: ['Brawler'],
    mp: 30,
    cd: 16,
    less: 0.4,
    dur: 4,
    d: 'Grits their teeth: takes 40% less damage for 4 seconds.',
  },
  finish: {
    n: 'Finish',
    type: 'finish',
    for: ['Assassin'],
    mp: 30,
    cd: 8,
    pow: 1.2,
    big: 3,
    below: 0.3,
    d: 'A blow that hits far harder on a monster below 30% health.',
  },
  pin: {
    n: 'Pinning Arrow',
    type: 'pin',
    aim: 'one',
    for: ['Archer'],
    mp: 20,
    cd: 9,
    pow: 0.8,
    dur: 2.5,
    d: 'Nails a monster to the ground: it cannot walk for 2.5 seconds. Bosses tear free.',
  },
  longshot: {
    n: 'Long Shot',
    type: 'line',
    aim: 'line',
    for: ['Archer'],
    mp: 25,
    cd: 8,
    pow: 1.6,
    wide: 16,
    d: 'One arrow through every monster in a straight line, as far as the first wall.',
  },
  blink: {
    n: 'Blink',
    type: 'blink',
    aim: 'way',
    for: ['Mage'],
    mp: 15,
    cd: 12,
    reach: 120,
    d: 'Jumps a short way out of trouble.',
  },
  repel: {
    n: 'Repel',
    type: 'repel',
    for: ['Mage'],
    mp: 30,
    cd: 12,
    pow: 0.8,
    range: 80,
    push: 70,
    d: 'A burst of force that hits and pushes back all around.',
  },
  raise: {
    n: 'Raise',
    type: 'raise',
    for: ['Necromancer'],
    mp: 35,
    cd: 12,
    reach: 260,
    d: 'The nearest fallen monster gets up and fights for the party, 3 at most.',
  },
  boneburst: {
    n: 'Bone Burst',
    type: 'bones',
    for: ['Necromancer'],
    mp: 30,
    cd: 10,
    pow: 1.8,
    range: 65,
    d: 'One of your dead bursts, hurting every monster around it.',
  },
  gravehands: {
    n: 'Grave Hands',
    type: 'hands',
    for: ['Necromancer'],
    mp: 30,
    cd: 12,
    pace: 0.5,
    range: 75,
    aim: 'ground',
    dur: 4,
    d: 'Hands reach out of the ground: monsters there walk at half speed for 4 seconds.',
  },
  withertouch: {
    n: 'Wither Touch',
    type: 'touch',
    aim: 'one',
    for: ['Necromancer'],
    mp: 25,
    cd: 9,
    less: 0.25,
    dur: 6,
    d: 'The strongest monster near deals 25% less damage for 6 seconds.',
  },
};
