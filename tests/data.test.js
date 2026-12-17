// The data tables only point at things that exist (a typo in a table fails here).
const { withPage, ok } = require('./lib');

module.exports = {
  'gear tables are consistent': () =>
    withPage(async page => {
      const bad = await page.evaluate(() => {
        const b = [];
        const slots = new Set(SLOTS.map(s => s[0]));
        for (const [k, G] of Object.entries(GEAR)) {
          if (!G.e) b.push(k + ' has no icon');
          G.slots.forEach(s => slots.has(s) || b.push(k + ' slot ' + s));
          for (const s in G.stat) if (!['atk', 'hp', 'def'].includes(s)) b.push(k + ' stat ' + s);
        }
        for (const [id, B] of Object.entries(BASES)) {
          if (!GEAR[B.k]) b.push(id + ' kind ' + B.k);
          if (B.wt && !ARMOR_WT[B.wt]) b.push(id + ' weight ' + B.wt);
          for (const s in B.stat || {})
            if (!['atk', 'hp', 'def'].includes(s)) b.push(id + ' stat ' + s);
        }
        const groups = new Set(
          Object.values(GEAR)
            .map(G => G.grp)
            .filter(Boolean),
        );
        for (const [k, W] of Object.entries({ ...WIELD, default: WIELD_DEFAULT })) {
          W.g.forEach(g => groups.has(g) || b.push(k + ' group ' + g));
          (W.armor || []).forEach(a => ARMOR_WT[a] || b.push(k + ' armor ' + a));
          if (!BASES[W.start] && !GEAR[W.start]) b.push(k + ' start ' + W.start);
        }
        CLASSES.forEach(c => WIELD[c] || b.push('no WIELD for class ' + c));
        Object.keys(ROLE).forEach(r => r === 'damage' || WIELD[r] || b.push('no WIELD for ' + r));
        for (const [k, G] of Object.entries(GRADE))
          if (!(G.mul >= 1) || !(G.w > 0)) b.push('grade ' + k);
        return b;
      });
      ok(!bad.length, bad.join(', '));
    }),
  'monster tables are consistent': () =>
    withPage(async page => {
      const bad = await page.evaluate(() => {
        const b = [];
        for (const [f, F] of Object.entries(FAMILY)) {
          if (!ELS[F.weak] || !ELS[F.resist]) b.push(f + ' elements');
          if (!MONSTER[F.boss]) b.push(f + ' boss ' + F.boss);
          F.roster.forEach(([k, w]) => (MONSTER[k] && w > 0) || b.push(f + ' roster ' + k));
          if (!['ears', 'tusks', 'wolf', 'bones', 'ghost'].includes(F.draw)) b.push(f + ' draw');
        }
        for (const [k, M] of Object.entries(MONSTER)) {
          if (M.rng && !['arrow', 'bolt'].includes(M.shot)) b.push(k + ' shoots nothing');
          if (!Object.values(FAMILY).some(F => F.boss === k || F.roster.some(r => r[0] === k)))
            b.push(k + ' is in no family');
        }
        DEPTHS.forEach((d, i) => {
          if (!FAMILY[d.fam]) b.push('depth ' + d.from + ' family ' + d.fam);
          if (i && d.from <= DEPTHS[i - 1].from) b.push('depths out of order at ' + d.from);
        });
        if (new Set(RELICS.map(r => r[0])).size !== RELICS.length) b.push('relic keys repeat');
        return b;
      });
      ok(!bad.length, bad.join(', '));
    }),
  'other tables are consistent': () =>
    withPage(async page => {
      const bad = await page.evaluate(() => {
        const b = [];
        const seasons = SEASONS.map(s => s.n);
        for (const [k, I] of Object.entries(INGREDIENTS)) {
          if (!ING_BY[I.by]) b.push(k + ' by ' + I.by);
          if (I.land && !['forest', 'cave', 'plains'].includes(I.land)) b.push(k + ' land');
          (I.season || []).forEach(s => seasons.includes(s) || b.push(k + ' season ' + s));
          if (!(I.w > 0)) b.push(k + ' weight');
        }
        for (const [k, B] of Object.entries(BLD)) if (!BLD_CAT[B.cat]) b.push(k + ' category');
        for (const [k, B] of Object.entries(BLD_IDEAS))
          if (!BLD_CAT[B.cat]) b.push(k + ' idea category');
        return b;
      });
      ok(!bad.length, bad.join(', '));
    }),
};
