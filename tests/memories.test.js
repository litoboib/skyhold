const { withPage, started, eq, ok } = require('./lib');
const phone = { seed: 'remember', viewport: { width: 640, height: 360 } };
const start = () => {
  SET.town = 'map';
  SET.t3d = false;
  S.heroAsked = true;
  summon();
};
module.exports = {
  'all ten personalities have distinct greetings and shared meals have two witnesses': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const r = await page.evaluate(() => {
        const [a, b] = S.champs;
        a.pers = 'Kind';
        const scene = { you: { c: a }, sel: { m: { c: b } } };
        const voices = Object.keys(PERS).map(p => {
          b.pers = p;
          scene.chats = {};
          conversation(scene, 'chat', 'ia');
          return scene.msg.split('“')[1].split('”')[0];
        });
        conversation(scene, 'meal', 'ta');
        conversation(scene, 'recall', 'ta');
        return [
          new Set(voices).size,
          voices.some(v => v.includes('soc.')),
          a.memories[0].who === b.name,
          b.memories[0].who === a.name,
          scene.msg.includes(a.name),
        ];
      });
      eq(r, [10, false, true, true, true], 'greetings and shared meal');
    }),
  'a friend is remembered after grief fades and reload cannot revive them': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const lost = await page.evaluate(() => {
        const [a, b] = S.champs;
        relAdd(a.name, b.name, 80);
        runResult(
          false,
          S.champs.map(c => ({ ...c, hp: c === b ? 0 : 15 })),
          1,
        );
        for (let i = 0; i < 50; i++) griefHour();
        save();
        return b.name;
      });
      await page.reload();
      await started(page);
      const r = await page.evaluate(n => {
        const a = S.champs[0];
        return [
          !!a.grief,
          allC().some(c => c.name === n),
          a.memories.map(m => m.kind),
          socialHtml(a, () => '').includes(n),
        ];
      }, lost);
      eq(r, [false, false, ['grief', 'loss'], true], 'lasting memory');
    }),
  'the memory list stays bounded and cycles without changing relationships': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      ok(
        await page.evaluate(() => {
          const [a, b] = S.champs;
          for (let i = 0; i < 12; i++) remember(b, { kind: 'meal', who: 'Guest' + i });
          const scene = { you: { c: a }, sel: { m: { c: b } } };
          // The world clock (S.wt) moves on by itself; nothing else may change.
          const now = () => JSON.stringify({ ...S, wt: 0 });
          const before = now();
          for (let i = 0; i < 7; i++) conversation(scene, 'recall', 'ia');
          return b.memories.length === 6 && scene.msg.includes('Guest11') && now() === before;
        }),
        'bounded read-only recall',
      );
    }),
};
