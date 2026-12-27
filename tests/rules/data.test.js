// The data tables only point at things that exist (a typo in a table fails here).
const fs = require('fs'),
  path = require('path');
const { withGame, ok, ROOT } = require('./lib');

module.exports = {
  'every icon is a picture, and every icon named is listed': () =>
    withGame(async game => {
      const r = await game.evaluate(() => ({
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
                fs.existsSync(path.join(ROOT, f))),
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
          r.icons.buffs[icon] && (['wall', 'wind', 'leech'].includes(k) || r.support.includes(k)),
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
    withGame(async game => {
      const bad = await game.evaluate(() => {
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
            if (!['atk', 'hp', 'def', 'regen'].includes(s)) b.push(id + ' stat ' + s);
        }
        for (const [k, W] of Object.entries({ ...WIELD, default: WIELD_DEFAULT })) {
          // Each of theirs is a weapon or a shield, and their first one is among them.
          W.w.forEach(w => GEAR[BASES[w]?.k || w]?.grp || b.push(k + ' weapon ' + w));
          if (!W.w.includes(W.start)) b.push(k + ' cannot hold their first weapon');
          (W.armor || []).forEach(a => ARMOR_WT[a] || b.push(k + ' armor ' + a));
          if (!BASES[W.start] && !GEAR[W.start]) b.push(k + ' start ' + W.start);
        }
        for (const id in BASES)
          if (GEAR[BASES[id].k]?.grp && !usersOf({ k: BASES[id].k, b: id }).length)
            b.push('nobody can use ' + id);
        // (An item's line shows both: its kind's words, then its own.)
        for (const id in BASES)
          if (BASES[id].d && BASES[id].d === GEAR[BASES[id].k]?.d) b.push(id + ' says it twice');
        for (const [id, set] of Object.entries(SETS)) {
          const slots = set.pieces.map(p => BASES[p] && GEAR[BASES[p].k].slots[0]);
          if (new Set(slots).size !== set.pieces.length || slots.includes(undefined))
            b.push('set ' + id + ' cannot be worn whole');
          if (set.pieces.some(p => BASES[p]?.drop !== 0)) b.push('set ' + id + ' drops anywhere');
          for (const s in { ...set.some, ...set.all })
            if (!['hp', 'atk'].includes(s) || !(set.all[s] > (set.some[s] || 0)))
              b.push('set ' + id + ' ' + s);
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
    withGame(async game => {
      const bad = await game.evaluate(() => {
        const b = [];
        for (const [f, F] of Object.entries(FAMILY)) {
          if (!ELS[F.weak] || !ELS[F.resist]) b.push(f + ' elements');
          if (!MONSTER[F.boss]) b.push(f + ' boss ' + F.boss);
          if (F.mini && !MONSTER[F.mini]) b.push(f + ' mini boss ' + F.mini);
          F.roster.forEach(([k, w]) => (MONSTER[k] && w > 0) || b.push(f + ' roster ' + k));
          if (!['ears', 'tusks', 'wolf', 'bones', 'ghost'].includes(F.draw)) b.push(f + ' draw');
        }
        for (const [k, M] of Object.entries(MONSTER)) {
          if (M.rng && !['arrow', 'bolt'].includes(M.shot)) b.push(k + ' shoots nothing');
          if (
            !Object.values(FAMILY).some(
              F => F.boss === k || F.mini === k || F.roster.some(r => r[0] === k),
            )
          )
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
    withGame(async game => {
      const bad = await game.evaluate(() => {
        const b = [];
        const seasons = SEASONS;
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
    withGame(async game => {
      const bad = await game.evaluate(() => {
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
        for (const [k, D] of Object.entries(TANK_SKILLS))
          if (!D.n || !(D.mp >= 0) || !(D.cd > D.dur) || !(D.star >= 1)) b.push('tank skill ' + k);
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
    withGame(async game => {
      const bad = await game.evaluate(() => {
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
};
