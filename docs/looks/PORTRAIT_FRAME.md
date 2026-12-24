# The pictures of the champion's portrait and bars

In a battle and in the Mist the champion you play stands large at the top left: a round portrait in
a frame, and beside it a health bar with a mana bar under it. The frame and the bars are made of
**four pictures**. The ones there now are simple drawings; better ones can take their place without
anything moving. `portrait.jpg` beside this page shows how it looks today.

## The four pictures

| Picture        | File now (in `assets/hud/`) | Size (width x height) | What it is                                                      |
| -------------- | --------------------------- | --------------------- | --------------------------------------------------------------- |
| Frame          | `portrait-frame.svg`        | 512 x 512             | The ring round the portrait. **See-through** middle and corners |
| Bar casing     | `bar-casing.svg`            | 512 x 96              | The metal case of a bar, used for both. **See-through** window  |
| Health filling | `fill-health.svg`           | 512 x 64              | A strip of red, filled from edge to edge, no border             |
| Mana filling   | `fill-mana.svg`             | 512 x 64              | The same strip in blue                                          |

- **Frame.** The hole is round, exactly in the middle, 384 pixels across (three quarters of the
  picture). Ornaments may reach the picture's edges, but not into the hole. The stars lie over the
  bottom of the ring, the role's badge over the lower right and the leader's footprints over the
  lower left: keep those places plain.
- **Casing.** The window where the filling shows is 448 x 64, in the middle: 32 pixels of metal at
  the left and right end, 16 above and below. Only the middle is stretched, so everything special (a
  point, a gem) belongs in the **first and last 64 pixels**; between them the metal must look the
  same all along. The casing lies over the filling.
- **Fillings.** The light comes from above: a soft pale line along the top, darker below. The strip
  slides out to the left as health is lost, so its **right end** is always the edge the player sees: a
  slightly brighter edge there looks good. No words, no numbers, no border.
- All are seen small (the frame about 80 to 100 pixels wide on a phone, a bar about 20 to 26 high):
  bold shapes, few fine lines.
- The look: dark forged iron, worn gold edges, deep red and deep blue; Diablo 4's mood.

## Putting a new picture in

1. Save it as WebP or PNG with a see-through background (the fillings need none), at the size above or
   exactly twice as large. Together the four should stay under about 150 KB, for they go inside the
   game's single file: WebP is much smaller than PNG.
2. Put it in `assets/hud/`: `portrait-frame.webp`, `bar-casing.webp`, `fill-health.webp`,
   `fill-mana.webp`.
3. Name it at the top of `css/raidparty.css` (`--pic-frame`, `--pic-casing`, `--pic-health`,
   `--pic-mana`): only the ending changes. Nothing else needs touching. If the new casing is twice as
   large, the two numbers after `--pic-casing` (`24 64`) double too.

An image generator often returns a painted background instead of a see-through one, and rarely hits
the sizes exactly: ask for a plain bright green background, and it can be cut out, straightened and
sized before it goes in.
