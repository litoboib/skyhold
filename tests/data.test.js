// The data tables only point at things that exist (a typo in a table fails here).
const fs = require('fs'),
  path = require('path');
const { withPage, ok } = require('./lib');

// Kit piece names written in the 3D code ('wall-door', 'roof-high-side', ...).
const KIT_WORD =
  /^(wall|roof|tower|battlement|column|structure|detail|fence|floor|barrels|bricks|ladder|overhang|stairs|tree)(-[a-z]+)*$/;
// Names of the kit's materials, which the code also writes, not pieces.
const MATERIALS = ['tree', 'fence'];
const kitNames = () => [
  ...new Set(
    fs
      .readdirSync(path.join(__dirname, '..', 'js'))
      .filter(f => /3d/.test(f) && f !== 'assets3d.js')
      .flatMap(f =>
        [...fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8').matchAll(/'([a-z-]+)'/g)]
          .map(m => m[1])
          .filter(n => KIT_WORD.test(n) && !MATERIALS.includes(n))
          // and the village kit's and the furniture's ('v:Wall_Plaster_Straight', 'p:Bench', ...)
          .concat(
            [
              ...fs
                .readFileSync(path.join(__dirname, '..', 'js', f), 'utf8')
                .matchAll(/'([vp]:[A-Za-z0-9_]+)'/g),
            ].map(m => m[1]),
          ),
      ),
  ),
];

module.exports = {
  'every icon is a picture, and every icon named is listed': () =>
    withPage(async page => {
      const r = await page.evaluate(() => ({
        icons: ICONS,
        spells: Object.entries(HEAL_SKILLS).map(([id, k]) => [id, k.icon, k.buff, k.type]),
        ails: Object.entries(AILMENTS).map(([id, a]) => [id, a.kind, a.icon]),
        buffIcons: Object.entries(BUFF_ICON),
        support: Object.keys(SUPPORT),
        inflicts: Object.entries(MONSTER)
          .filter(([, m]) => m.inflict)
          .map(([id, m]) => [id, m.inflict]),
      }));
      for (const kind of ['spells', 'buffs', 'debuffs', 'curses'])
        for (const [n, f] of Object.entries(r.icons[kind]))
          ok(
            // (the single-file build carries the picture itself in place of its file name)
            f.startsWith('data:image/webp;base64,') ||
              (new RegExp(`^assets/icons/${kind}/[a-z0-9-]+\\.webp$`).test(f) &&
                fs.existsSync(path.join(__dirname, '..', f))),
            `${kind} icon ${n}: no picture at ${f.slice(0, 60)}`,
          );
      for (const [id, icon, buff, type] of r.spells) {
        ok(!icon || r.icons.spells[icon], `spell ${id}: icon ${icon} is not in ICONS.spells`);
        ok(
          type !== 'hot' ? !buff : r.icons.buffs[buff],
          `spell ${id}: buff ${buff} is not in ICONS.buffs`,
        );
      }
      for (const [k, icon] of r.buffIcons)
        ok(
          r.icons.buffs[icon] && (k === 'wall' || r.support.includes(k)),
          `BUFF_ICON ${k}: ${icon} is not in ICONS.buffs, or ${k} is no skill`,
        );
      for (const [id, kind, icon] of r.ails)
        ok(
          (kind === 'debuff' || kind === 'curse') && r.icons[kind + 's'][icon],
          `ailment ${id}: icon ${icon} is not in ICONS.${kind}s`,
        );
      for (const [id, [ail, p]] of r.inflicts)
        ok(r.ails.some(a => a[0] === ail) && p > 0 && p <= 1, `monster ${id}: inflict ${ail} ${p}`);
    }),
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
  'champion, skill and building tables are consistent': () =>
    withPage(async page => {
      const bad = await page.evaluate(() => {
        const b = [],
          res = Object.keys(RESN);
        for (const [r, list] of Object.entries(SKILLS)) {
          if (!ROLE[r]) b.push('skills for unknown role ' + r);
          list.forEach(n => {
            if (!DESC[n]) b.push(n + ' has no description');
            if (SUPPORT[n] === undefined) b.push(n + ' has no strength in SUPPORT');
          });
        }
        for (const [k, H] of Object.entries(HEAL_SKILLS))
          if (!H.n || !(H.mp >= 0) || !(H.cd > 0)) b.push('heal skill ' + k);
        for (const [k, D] of Object.entries(DPS_SKILLS)) {
          if (!D.n || !(D.mp >= 0) || !(D.cd > 0)) b.push('damage skill ' + k);
          (D.for || []).forEach(
            f => ['melee', 'ranged'].includes(f) || CLASSES.includes(f) || b.push(k + ' for ' + f),
          );
        }
        for (const [el, list] of Object.entries(MAGE_SPELLS)) {
          if (!ELS[el]) b.push('spells for unknown element ' + el);
          list.forEach(sp => (sp.n && sp.lv >= 1) || b.push(el + ' spell ' + sp.n));
        }
        for (const [k, L] of Object.entries(LEG)) if (!ROLE[L.role]) b.push(k + ' role ' + L.role);
        for (const [k, F] of Object.entries(FURNITURE))
          for (const r in F.cost || {}) res.includes(r) || b.push(k + ' costs ' + r);
        for (const [k, P] of Object.entries(PROMOTE))
          for (const r in P.cost) res.includes(r) || b.push('promotion ' + k + ' costs ' + r);
        for (const [k, sk] of Object.entries(JSK)) {
          if (!SKL[sk]) b.push('job ' + k + ' skill ' + sk);
          if (!BLD[k]) b.push('job skill for unknown building ' + k);
        }
        for (const k in JOB) if (!BLD[k]) b.push('job for unknown building ' + k);
        for (const k in ROOMS)
          BLD[k] || ['lodge', 'guard'].includes(k) || b.push('room for unknown building ' + k);
        TOWER.classes.forEach(c => CLASSES.includes(c) || b.push('tower class ' + c));
        return b;
      });
      ok(!bad.length, bad.join(', '));
    }),
  'life, summoning and item tables are consistent': () =>
    withPage(async page => {
      const bad = await page.evaluate(() => {
        const b = [],
          pers = Object.keys(PERS),
          isPers = (p, where) => pers.includes(p) || b.push(where + ': unknown personality ' + p),
          up = (a, where) =>
            a.every((x, i) => !i || x >= a[i - 1]) || b.push(where + ' should only rise');
        // Personalities: likes, wishes and clashes name real ones (and real furniture, places).
        for (const [p, likes] of Object.entries(LEISURE.likes)) {
          isPers(p, 'LEISURE');
          for (const s in likes) LEISURE.spots[s] || b.push('LEISURE ' + p + ' likes ' + s);
        }
        for (const [k, sp] of Object.entries(LEISURE.spots)) {
          if (!(sp.w > 0)) b.push('LEISURE spot ' + k + ' weight');
          // Planned spots (not live yet) may name buildings that do not exist yet.
          if (sp.live && sp.bld && !BLD[sp.bld]) b.push('LEISURE ' + k + ' at ' + sp.bld);
        }
        for (const [p, list] of Object.entries(WISH.likes)) {
          isPers(p, 'WISH');
          list.forEach(f => FURNITURE[f] || b.push('WISH ' + p + ' wants ' + f));
        }
        for (const [p, list] of Object.entries(CLASH)) {
          isPers(p, 'CLASH');
          list.forEach(q => isPers(q, 'CLASH ' + p));
        }
        for (const [by, who] of Object.entries(AFF)) {
          if (!ING_BY[by]) b.push('AFF for unknown work ' + by);
          for (const w in who)
            ROLE[w] || CLASSES.includes(w) || b.push('AFF ' + by + ' for unknown ' + w);
        }
        WANDER.res.forEach(r => RESN[r] || b.push('WANDER finds unknown ' + r));
        // Champions: every role has base stats; star tables line up and only rise.
        for (const r in ROLE) {
          const B = BASE[r];
          if (!B || !(B.hp > 0) || !(B.atk > 0) || !(B.def >= 0)) b.push('BASE for ' + r);
        }
        up(STAR, 'STAR');
        up(MULT, 'MULT');
        up(HEAL_LEARN, 'HEAL_LEARN');
        up(DPS_LEARN, 'DPS_LEARN');
        if (HEAL_LEARN.length !== STAR.length || DPS_LEARN.length !== STAR.length)
          b.push('HEAL_LEARN and DPS_LEARN need one entry per star, like STAR');
        const base = SUMMON_ODDS.base.reduce((a, [, p]) => a + p, 0);
        if (base !== 100) b.push('SUMMON_ODDS.base adds up to ' + base + ', not 100');
        up(
          SUMMON_ODDS.high.map(h => h.star),
          'SUMMON_ODDS.high stars',
        );
        SUMMON_ODDS.high.forEach(
          h => (h.pct > 0 && h.at > 0) || b.push('SUMMON_ODDS for star ' + h.star),
        );
        const skinIds = SKINS.map(k => k.id);
        if (new Set(skinIds).size !== skinIds.length) b.push('skin ids repeat');
        SKINS.forEach(k => (ROLE[k.r] && k.p > 0 && k.n && k.e) || b.push('skin ' + k.id));
        // Items and monsters: every one has a name and icon, and no number is below zero.
        for (const [k, C] of Object.entries(CONSUMABLE))
          if (!C.e || !C.n || !C.d) b.push('consumable ' + k + ' needs e, n and d');
        if (!(ENCHANT.max <= 1 && ENCHANT.base <= ENCHANT.max)) b.push('ENCHANT chances');
        for (const [k, M] of Object.entries(MONSTER)) {
          if (!M.n || !M.e) b.push('monster ' + k + ' needs n and e');
          for (const [f, v] of Object.entries(M))
            if (typeof v === 'number' && !(v >= 0)) b.push('monster ' + k + ' ' + f + ' = ' + v);
        }
        return b;
      });
      ok(!bad.length, bad.join(', '));
    }),
  // A missing kit piece draws nothing, without an error: this catches a misspelled one.
  'every 3D kit piece the code builds with is packed': () =>
    withPage(async page => {
      // Stonebridge's own models (js/stonebridgeplaces.js) are town packs, not kit pieces.
      const { PLACES } = await import(path.join(__dirname, '..', 'js', 'stonebridgeplaces.js')),
        town = Object.keys(PLACES.models);
      const missing = await page.evaluate(
        ([names, town]) => {
          const all = [...names];
          for (const h of Object.values(T3HOUSE)) all.push(...Object.values(V3WALL[h.wall] || {}));
          return [...new Set(all)].filter(n => !A3D.kit[n] && !town.includes(n));
        },
        [kitNames(), town],
      );
      ok(!missing.length, 'not in js/assets3d.js: ' + missing.join(', '));
    }),
  // Art stays lean: each packed piece is used by the code and none is outsized. A limit here is
  // about half again the biggest such piece now; a model or picture past it was likely added
  // at full size by mistake (pack it with scripts/pack3d.mjs, which squeezes it).
  'packed art is all used and each piece stays small': () =>
    withPage(async page => {
      const KB = 1024,
        LIMIT = { kit: 110 * KB, chars: 120 * KB, skins: 40 * KB, tex: 30 * KB, picture: 160 * KB };
      const r = await page.evaluate(names => {
        const used = new Set(names);
        const sizes = {};
        for (const sec of ['kit', 'chars', 'skins', 'tex'])
          for (const [k, v] of Object.entries(A3D[sec]))
            sizes[sec + ':' + k] = Math.round((v.length * 3) / 4); // base64 to bytes
        return { unused: Object.keys(A3D.kit).filter(k => !used.has(k)), sizes };
      }, kitNames());
      ok(!r.unused.length, 'packed but never built: ' + r.unused.join(', '));
      const big = Object.entries(r.sizes).filter(([k, n]) => n > LIMIT[k.split(':')[0]]);
      for (const f of fs
        .readdirSync(path.join(__dirname, '../assets'))
        .filter(f => /\.(webp|png)$/.test(f))) {
        const n = fs.statSync(path.join(__dirname, '../assets', f)).size;
        if (n > LIMIT.picture) big.push(['assets/' + f, n]);
      }
      ok(
        !big.length,
        'too big: ' + big.map(([k, n]) => `${k} ${Math.round(n / KB)} KB`).join(', '),
      );
    }),
};
