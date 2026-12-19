const { withPage, eq, ok } = require('./lib');
const phone = { seed: 'south-gate', viewport: { width: 360, height: 640 } };
function town() {
  SET.t3d = false;
  S.heroAsked = true;
  summon();
  fight(1);
  cancelAnimationFrame(R.raf);
}
module.exports = {
  'town banners change on capture and respect motion preferences': () =>
    withPage(phone, async page => {
      await page.evaluate(town);
      const compare = () =>
        page.evaluate(() => {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 160;
          const ctx = canvas.getContext('2d');
          function frame(freed, t) {
            R.t = t;
            ctx.clearRect(0, 0, 160, 160);
            districtBanner(ctx, { freed, cheer: 3.6, i: 0 }, 70, 135, 1);
            return canvas.toDataURL();
          }
          return [frame(false, 1) !== frame(true, 1), frame(true, 1) !== frame(true, 2)];
        });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.evaluate(() => (SET.anim = true));
      eq(await compare(), [true, true], 'animated cloth');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      eq(await compare(), [true, false], 'reduced motion');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.evaluate(() => (SET.anim = false));
      eq(await compare(), [true, false], 'animations off');
      ok(
        await page.evaluate(() => byId('rmsg').getBoundingClientRect().bottom < innerHeight * 0.4),
        'intro leaves the party visible',
      );
    }),
  'a district plays one bell sequence and impact sounds respect volume and rate limits': () =>
    withPage(phone, async page => {
      await page.evaluate(town);
      const data = await page.evaluate(() => {
        performance.now = () => 1000;
        let notes = 0;
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args) {
          notes++;
          return start.apply(this, args);
        };
        SET.muted = false;
        SET.sfx = SET.master = 80;
        const sounds = [];
        on('sound', key => sounds.push(key));
        for (const g of R.gobs.filter(g => g.camp === 0)) raidHurtGob(g, 1e5, R.lead, '');
        const active = notes;
        SET.muted = true;
        sfx('liberate');
        SET.muted = false;
        SET.sfx = 0;
        sfx('crush');
        SET.sfx = 80;
        SET.master = 0;
        sfx('clash');
        return [R.LS, R.map.camps[0].freed, sounds, active, notes];
      });
      eq(data, [1, true, ['liberate'], 8, 8], 'one impact and a three-note layered bell');
    }),
};
