# Three looks for the menus

**Decided by the owner, 25 December 2026: iron and gold, with the drawn pictures** (health a red heart,
mana a blue drop). It is built: the game wears it now. Leather and stone are gone from the code; the
sheets below are kept as a record of the choice.

The town and the fights were dark and heavy, but the menus round them were pale blue, lavender and
white. These were the three ways to make the menus belong to the same world.

**Start here:** [looks-three.jpg](../looks/looks-three.jpg) shows the three looks side by side on three
screens: Champions, a fight, and the choice of your champion at the start.

Each other picture sheet shows pairs: today's screen, and beside it on the right the new look, at your phone's
size: the town, Champions, a champion's page, Inventory, Party, Store, Inn, Settings and a question.

| Look                     | Sheet                               |
| ------------------------ | ----------------------------------- |
| 1. Iron and gold         | [iron.jpg](../looks/iron.jpg)       |
| 2. Leather and parchment | [leather.jpg](../looks/leather.jpg) |
| 3. Stone and ember       | [ember.jpg](../looks/ember.jpg)     |

## 1. Iron and gold

Cold, dark brushed metal with sharp corners and thin gold lines. The main button on a screen is a
gold plate; the tab you are on has gold letters and a gold bar under it.

- **Good:** closest to Diablo 4. Calm: the champions' pictures are the brightest thing on the
  screen. Gold matches the start screen and the game's name as they are now.
- **Weak:** the most familiar of the three; many dark fantasy games look like this. The Store, with
  a gold button on every card, is a lot of gold at once.

## 2. Leather and parchment

Brown stitched leather with brass corners, and pages of old paper with dark ink on them. The main
button is dark red leather; the tab you are on is brass.

- **Good:** the warmest, and the one with the most character of its own. It matches the parchment
  people in town already speak on. Dark ink on paper is easy to read in daylight.
- **Weak:** the least dark. The paper pages are bright beside the night town and the fights, and the
  look is more cosy adventure than Diablo. The stitches make small buttons busier.

## 3. Stone and ember

Rough dark stone with chipped corners, lit from below by a red-orange glow. What you have chosen
glows like coal; the main button is burning orange.

- **Good:** the moodiest, nearest to Path of Exile 2, and what you have chosen is very easy to see.
- **Weak:** strong orange everywhere can tire the eyes, and it is close to the red of warnings and
  of the red circles in a fight. The gold and blue start screen would need repainting to match.

## What I recommend

**Iron and gold.** It fits the town, the fights and the start screen as they are, it keeps the eye
on the champions, and it leaves red and orange free to mean danger. If it feels too cold, the
parchment of look 2 could be used in it for things that are read, such as the Journal.

## Good to know

- Sizes and places are the same in all three; only colours, frames and the letters of some headings
  change. The letters are the game's own.
- **Fights and trips wear the look too** (new, 24 December 2026): the frame round your champion, the
  cases of the bars, the strip along the top, the skill circles, the buttons, the messages, a
  monster's card, the map's frame and the bar before a town's defense. Health stays red and mana
  blue in every look. Iron keeps the frame the game has; leather is stitched, stone glows in its
  cracks. The sheets of the three looks above show the menus only.
- **How a new town begins wears the look too** (24 December 2026): the bells, the choice of one of
  five, the arrival, the lessons in the street and who comes along; so do the potions to choose from
  in a fight, the Apothecary's order and packing potions.
- The start screen stays as it is, apart from Settings, which opens over it. The colourful little
  pictures (hearts, swords, beds) stay too, unless you also want the drawn ones: see below.
- The tax question, the jail, a trip's page and its report, the box after a battle and the Journal
  now wear the looks too. The box in which people in town talk keeps its own parchment in all three.
- All are drawn by the phone itself: no downloads, no moving glows or blurs.

## Drawn pictures instead of emoji

The little pictures in the menus today are emoji: every phone draws its own, all in bright colours.
Here is one set of our own, drawn by one hand in three tones that come from the look: gold on iron,
dark ink on parchment, ember on stone. The owner chose them
together with iron.

| What to look at                                         | Sheet                                                     |
| ------------------------------------------------------- | --------------------------------------------------------- |
| Every picture, at its real size and large               | [pictures.jpg](../looks/pictures.jpg)                     |
| Iron with drawn pictures beside today: the main screens | [iron-drawn.jpg](../looks/iron-drawn.jpg)                 |
| A fight and a trip into the Mist, beside today          | [iron-drawn-fight.jpg](../looks/iron-drawn-fight.jpg)     |
| The other pages: tax, jail, talking, Journal, rooms     | [iron-drawn-more.jpg](../looks/iron-drawn-more.jpg)       |
| How a new town begins, beside today                     | [iron-drawn-opening.jpg](../looks/iron-drawn-opening.jpg) |
| Leather and ember with drawn pictures, a few screens    | [others-drawn.jpg](../looks/others-drawn.jpg)             |

- **Good:** the menus look like one game, the same on every phone, and the champions are the only
  colourful thing on the screen. The pictures are told apart by their shape, so they also work for
  people who do not see colours well.
- **Weak:** colour helped to find things fast. So the two that are looked for in a hurry **keep their
  colour in every look: health is a red heart, mana a blue drop**. A few emoji that are close to each
  other now share a picture (all breads, all dogs and hounds, garlic and onion); the word beside them
  tells which it is.

**What is replaced:** 209 kinds of emoji (642 places in the source) by 192 pictures, in the menus, on
the town's map and signs, in the rooms and in the battle's bars. **What stays:** plain signs in the
colour of the words (✕ to close, ✓, arrows, − and +), the painted icons of skills, potions and gear, and a
hero's own mark when it is chosen in the small lists that a phone draws itself.

Nothing moves: the emoji keeps its place and the picture lies over it, so rows and buttons are as
large as before and a screen reader says the same words. Champions, with a hundred of them, opens as
fast as today (measured three times on a slowed computer: 1 in a hundred slower, equal, 1 in a hundred
faster). For that, the stars on the cards stay the plain gold signs they are.

## Where it is in the code

- `css/looks/frame.css` says which part of a screen is a plate, a slab or a button, `fight.css` does the
  same for a fight, and `iron.css` holds the colours. They come after all the other sheets.
- `js/pictoart.js` and `js/pictothings.js` hold the drawings, `js/pictomap.js` says which stands for which emoji (the wording in `js/text.js`
  keeps its emoji), `js/pictos.js` puts them there, and `css/looks/pictos.css` says where the ground is
  pale. A new emoji needs a drawing: `tests/pictos.test.js` names those without one, and checks on
  every screen in `scripts/lookscreens.js` that nothing moves and each picture can be seen.
- The other two looks and the script that took the sheets are in the history, before this was turned on.
