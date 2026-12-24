# Three looks for the menus

The town and the fights are dark and heavy, but the menus round them are pale blue, lavender and
white. Here are three ways to make the menus belong to the same world. **Nothing has changed in the
game yet**: players see what they saw before until you choose.

Each picture sheet shows pairs: today's screen, and beside it on the right the new look, at your phone's
size: the town, Units, a champion's page, Inventory, Party, Store, Inn, Settings and a question.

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
- The battle screen's own buttons are not part of this. Only the box that tells how a battle ended
  follows the look.
- The start screen stays as it is, apart from Settings, which opens over it. The colourful little
  pictures (hearts, swords, beds) stay too, unless you also want the drawn ones: see below.
- The tax question, the jail, a trip's page and its report, the box after a battle and the Journal
  now wear the looks too. The box in which people in town talk keeps its own parchment in all three.
- All are drawn by the phone itself: no downloads, no moving glows or blurs.

## Drawn pictures instead of emoji

The little pictures in the menus today are emoji: every phone draws its own, all in bright colours.
Here is one set of our own, drawn by one hand in three tones that come from the look: gold on iron,
dark ink on parchment, ember on stone. **This is a separate choice, and it is switched off too**:
players see no change until you say so.

| What to look at                                               | Sheet                                               |
| ------------------------------------------------------------- | --------------------------------------------------- |
| Every picture, at its real size and large                     | [pictures.jpg](../looks/pictures.jpg)               |
| Iron with drawn pictures beside today: the main screens       | [iron-drawn.jpg](../looks/iron-drawn.jpg)           |
| The same: other pages, tax, jail, trip, talking, battle's end | [iron-drawn-more.jpg](../looks/iron-drawn-more.jpg) |
| Leather and ember with drawn pictures, a few screens          | [others-drawn.jpg](../looks/others-drawn.jpg)       |

- **Good:** the menus look like one game, the same on every phone, and the champions are the only
  colourful thing on the screen. The pictures are told apart by their shape, so they also work for
  people who do not see colours well.
- **Weak:** colour helped to find things fast: a red heart and a blue drop are quicker to spot than a
  gold heart and a gold drop. A few emoji that are close to each other now share a picture (all
  breads, all dogs and hounds, garlic and onion); the word beside them tells which it is.

**What is replaced:** 208 kinds of emoji (627 places in the source) by 191 pictures, in the menus, on
the town's map and signs, in the rooms and in the battle's bars. **What stays:** plain signs in the
colour of the words (✕ to close, ✓, arrows, − and +), the painted icons of skills and gear, and a
hero's own mark when it is chosen in the small lists that a phone draws itself.

Nothing moves: the emoji keeps its place and the picture lies over it, so rows and buttons are as
large as before and a screen reader says the same words. Opening Units with a hundred champions
takes about a tenth longer: 0.27 instead of 0.245 seconds on our test computer, slowed down to be
like a weak phone.

**What you would decide:** (1) drawn pictures or emoji; (2) if drawn, all in the look's own colours
as here, or with a red heart and a blue mana drop kept as the only colours.

## Trying them (from the source)

`npm start`, then add the look to the address: http://localhost:8080/?look=iron, `?look=leather` or
`?look=ember`. For the drawn pictures add `icons=drawn`: http://localhost:8080/?look=iron&icons=drawn
(or `?icons=drawn` alone, with today's menus). Players' copies of the game do not have them. That
means they cannot be tried on the phone app yet; the sheets are the way to compare.

For whoever builds the chosen one: `css/looks/frame.css` says which part of a screen is a plate, a
slab or a button, and each look is one small file of colours beside it. `node scripts/looks.js`
takes the sheets again. The drawn pictures: `js/pictoart.js` holds the drawings and says which stands
for which emoji (the wording in `js/text.js` keeps its emoji), `js/pictos.js` puts them there, and
`css/looks/pictos.css` says which places take the light ones and which the dark.
