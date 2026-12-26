// What the menus' samples share, run on today's page: its screens told as the parts of
// godot/ui/look/parts.gd, read from what it shows.
module.exports = () => {
  const esc = s => s.replaceAll('[', '[lb]'),
    tidy = s =>
      s
        .replace(/[ \t\n]+/g, ' ')
        .replace(/ ?¶ ?/g, '\n')
        .trim();
  // Words with their bold parts, as Godot's BBCode.
  const rich = el => {
    const go = n => {
      if (n.nodeType === 3) return esc(n.textContent);
      if (n.nodeType !== 1 || n.tagName === 'BUTTON' || n.tagName.toLowerCase() === 'svg')
        return '';
      if (n.tagName === 'BR') return '¶';
      const inner = [...n.childNodes].map(go).join('');
      if (/^(B|STRONG)$/.test(n.tagName) && inner.trim()) return `[b]${inner}[/b]`;
      if (n.tagName === 'SMALL' && n.nextSibling?.nodeType === 3) return inner + ' ';
      return n.tagName === 'DIV' || n.tagName === 'LI' ? `${inner}¶` : inner;
    };
    return tidy([...el.childNodes].map(go).join('')).replace(/\n+$/, '');
  };
  const wordsIn = el => tidy(el.textContent || '');
  // Which drawing it is, by its look.
  const names = new Map();
  const same = s => {
    const d = document.createElement('div');
    d.innerHTML = s;
    return d.querySelector('svg')?.innerHTML || '';
  };
  for (const id of [
    ...['t:taunt', 'c:sweep', 'w:wall', 'k:bash', 'b:bubble'],
    ...Object.keys(TANK_SKILLS).map(k => 'r:' + k),
    ...Object.keys(HEAL_SKILLS).map(k => 'h:' + k),
    ...Object.keys(DPS_SKILLS).map(k => 'd:' + k),
    ...Object.keys(SUPPORT_USE).map(k => 's:' + k),
  ])
    if (skillPic(id)) names.set(same(skillPic(id)), 'skill:' + id);
  const pic = el => names.get(el?.querySelector('svg')?.innerHTML || '-') || '';
  // A button, and what it asks for: today's data attributes.
  const tap = b => {
    const [[what = '', first] = [], ...more] = Object.entries(b.dataset);
    return {
      t: wordsIn(b),
      what: what || b.id || 'tap',
      with: { ...(first === undefined ? {} : { k: first }), ...Object.fromEntries(more) },
      ...(b.disabled ? { off: true } : {}),
      ...(b.classList.contains('on') || b.getAttribute('aria-pressed') === 'true'
        ? { on: true }
        : {}),
      ...(!wordsIn(b) && b.getAttribute('aria-label') ? { t: b.getAttribute('aria-label') } : {}),
    };
  };
  const byName = n => allC().find(c => c.name === n);
  const card = d => {
    if (d.classList.contains('hm'))
      return {
        ic: wordsIn(d.querySelector('span')),
        t: wordsIn(d.querySelector('b')),
        lines: [wordsIn(d.querySelector('small'))],
        ...(d.tagName === 'BUTTON' ? (({ t: _, ...x }) => x)(tap(d)) : {}),
      };
    const b = d.querySelector('b'),
      bar = d.querySelector('.hb i'),
      who = b && byName(wordsIn(b).replace(/^☀️ ?/, ''));
    return {
      ...(who
        ? { c: window.who(who) }
        : { ic: wordsIn(d.querySelector('.ic, .ski, div') || d).slice(0, 8) }),
      ...(b ? { t: wordsIn(b) } : {}),
      ...(d.querySelector('.st') ? { stars: wordsIn(d.querySelector('.st')).length } : {}),
      ...(bar
        ? {
            share: parseFloat(bar.style.width) / 100,
            col: hex(getComputedStyle(bar).backgroundColor),
          }
        : {}),
      lines: [...d.querySelectorAll('small, .pickNote')].map(wordsIn).filter(Boolean),
      ...(d.classList.contains('empty') ? { empty: true } : {}),
      ...(d.tagName === 'BUTTON' ? (({ t: _, ...x }) => x)(tap(d)) : {}),
    };
  };
  const hex = c => {
    const m = /(\d+)\D+(\d+)\D+(\d+)/.exec(c || '');
    return m
      ? m
          .slice(1, 4)
          .map(x => (+x).toString(16).padStart(2, '0'))
          .join('')
      : c;
  };
  const shown = el => {
    const s = getComputedStyle(el);
    return (
      s.display !== 'none' &&
      s.visibility !== 'hidden' &&
      !el.hidden &&
      !el.classList.contains('sr')
    );
  };
  // Everything in el, in order.
  const parts = (el, skip = '') => {
    const out = [];
    const last = k => (out.at(-1)?.k === k ? out.at(-1) : (out.push({ k, list: [] }), out.at(-1)));
    const go = n => {
      if (n.nodeType === 3) {
        if (n.textContent.trim()) out.push({ k: 'words', t: esc(tidy(n.textContent)) });
        return;
      }
      if (n.nodeType !== 1 || !shown(n) || (skip && n.matches(skip))) return;
      const c = n.classList,
        tag = n.tagName;
      if (n.matches('.sth, .ghead')) {
        const b = n.querySelector('button'),
          side = n.querySelector('span');
        out.push({
          k: 'title',
          t: wordsIn(n.querySelector('h2')),
          ...(b ? { button: tap(b) } : side ? { side: wordsIn(side) } : {}),
        });
      } else if (/^H[1-4]$/.test(tag))
        out.push({ k: 'title', t: wordsIn(n), ...(tag === 'H3' ? { size: 16 } : {}) });
      else if (tag === 'SVG' || tag === 'svg' || tag === 'IMG' || tag === 'CANVAS') return;
      else if (tag === 'TABLE')
        out.push({
          k: 'rows',
          list: [...n.querySelectorAll('tr')].map(r => {
            const [a, b] = r.children,
              bar = a.querySelector('.hb i');
            return {
              a: wordsIn(a),
              b: b ? rich(b) : '',
              ...(pic(a) ? { pic: pic(a) } : {}),
              ...(r.style.opacity ? { dim: true } : {}),
              ...(bar ? { share: parseFloat(bar.style.width) / 100 } : {}),
            };
          }),
        });
      else if (c.contains('lgs'))
        out.push({ k: 'facts', list: [...n.children].map(d => [...d.children].map(wordsIn)) });
      else if (c.contains('mh')) out.push({ k: 'mats', t: wordsIn(n), list: [] });
      else if (c.contains('mr') || n.querySelector(':scope > .mb')) {
        const bar = n.querySelector('.mb'),
          i = bar?.querySelector('i');
        last('mats').list.push({
          ic: wordsIn(n.querySelector('.mi') || n).slice(0, 4),
          t: wordsIn(bar?.querySelector('em') || n),
          share: i ? parseFloat(i.style.width) / 100 : 0,
          ok: !!bar?.classList.contains('ok'),
          ...(i?.style.background ? { col: hex(getComputedStyle(i).backgroundColor) } : {}),
        });
      } else if (n.matches('ul.jail, #taxdlg ul, .twho'))
        out.push({
          k: 'people',
          list: [...n.children].map(r => {
            const name = wordsIn(r.querySelector('b')),
              b = r.querySelector('button');
            return {
              c: window.who(allC().find(c => name.endsWith(c.name))),
              t: name,
              ...(b
                ? {
                    what: wordsIn(r.querySelector('div > span')),
                    note: wordsIn(r.querySelector('div > small')),
                    button: tap(b),
                  }
                : {}),
              ...(r.querySelector('.tbar')
                ? {
                    bars: [...r.querySelectorAll('.tbar')].map(x => [
                      wordsIn(x.querySelector('small')),
                      parseFloat(x.querySelector('i > i').style.width) / 100,
                      x.classList.contains('hp')
                        ? '3f9a62'
                        : x.classList.contains('mp')
                          ? '4478d8'
                          : 'd9a43a',
                    ]),
                  }
                : {}),
              ...(r.querySelector('em') ? { what: wordsIn(r.querySelector('em')) } : {}),
            };
          }),
        });
      else if (c.contains('bpots') || c.contains('wishes'))
        out.push({
          k: 'cards',
          least: 150,
          list: [...n.children].map(b => ({
            ...(b.dataset.brew
              ? { pic: 'kind:' + b.dataset.brew }
              : { ic: wordsIn(b.querySelector('b')) }),
            t: b.dataset.brew
              ? wordsIn(b.querySelector('b'))
              : tidy(b.querySelector('span').firstChild.textContent),
            lines: [...b.querySelectorAll('small')].map(wordsIn),
            ...(b.dataset.brew ? (({ t: _, ...x }) => x)(tap(b)) : {}),
          })),
        });
      else if (c.contains('brewing')) {
        out.push({
          k: 'meter',
          t: wordsIn(n.querySelector('b')),
          share: parseFloat(n.querySelector('.bbar i').style.width) / 100,
          note: wordsIn(n.querySelector('small')),
        });
        for (const x of n.querySelectorAll('button')) go(x);
      } else if (c.contains('packForecast'))
        out.push({
          k: 'meter',
          t: wordsIn(n.querySelector('strong')),
          share: parseFloat(n.querySelector('i').style.width) / 100,
          note: wordsIn(n.querySelector('small')),
          col: c.contains('over') ? 'ff9d91' : c.contains('heavy') ? 'ffcf84' : '83d5c2',
        });
      else if (n.matches('.fedRow, .lvr')) {
        const [less, more] = n.querySelectorAll('button');
        out.push({
          k: 'fewer',
          t: wordsIn(n.querySelector('b, span')),
          less: { ...tap(less), t: '−' },
          more: { ...tap(more), t: '+' },
        });
      } else if (c.contains('manyRow')) {
        const bs = n.querySelectorAll('button');
        out.push({
          k: 'many',
          n: +wordsIn(n.querySelector('b')),
          most: +bs[2].dataset.many,
          what: 'many',
        });
        go(bs[3]);
      } else if (c.contains('packFrame'))
        out.push({
          k: 'tick',
          t: wordsIn(n),
          on: n.querySelector('input').checked,
          what: 'act',
          with: { k: 'pack-frame' },
        });
      else if (c.contains('guild')) {
        const [left, right] = n.children;
        out.push({ k: 'two', left: parts(left, skip), right: parts(right, skip) });
      } else if (tag === 'SELECT')
        out.push({
          k: 'pick',
          list: [...n.options].map(o => [o.value, o.text]),
          at: n.value,
          what: 'person',
          with: { k: n.dataset.person },
        });
      else if (tag === 'DETAILS') {
        out.push({ k: 'words', t: '[b]' + wordsIn(n.querySelector('summary')) + '[/b]' });
        for (const x of n.children) if (x.tagName !== 'SUMMARY') go(x);
      } else if (n.matches('.mistChoices > div:not(.farpick)') && n.querySelector('button')) {
        const s = n.querySelector('span');
        if (s) out.push({ k: 'words', t: wordsIn(s) });
        out.push({ k: 'chips', list: [...n.querySelectorAll('button')].map(tap) });
      } else if (c.contains('trade'))
        out.push({
          k: 'go',
          two: true,
          list: [...n.children].map(x => ({ ...tap(x), kind: 'btn' })),
        });
      else if (c.contains('party') || c.contains('skg') || c.contains('hms') || c.contains('hwho'))
        out.push({ k: 'cards', list: [...n.children].filter(shown).map(card) });
      else if (n.matches('.chips, .jtabs, .farpick, .erun'))
        out.push({ k: 'chips', list: [...n.querySelectorAll('button')].map(tap) });
      else if (tag === 'BUTTON') {
        const kind = n.matches('.cta, .pb, .go, .sbuy') ? 'go' : 'btn';
        last('go').list.push({ ...tap(n), kind });
      } else if (n.matches('.dt, .hcard, .mpanel, .lgc, .mistOffer, article'))
        out.push({
          k: 'box',
          ...(tag === 'ARTICLE' ? { look: 'plate' } : {}),
          parts: parts(n, skip),
        });
      else if (
        tag === 'P' ||
        tag === 'SMALL' ||
        ![...n.querySelectorAll('*')].some(x =>
          /^(P|DIV|BUTTON|TABLE|UL|OL|H2|H3|SECTION|LABEL)$/.test(x.tagName),
        )
      ) {
        const said = rich(n);
        if (said)
          out.push({
            k: 'words',
            t: said,
            ...(n.matches('.syp, .pn, .pd, .mnote, small') ||
            /mute/.test(n.getAttribute('style') || '')
              ? { mute: true }
              : {}),
          });
        for (const b of n.querySelectorAll('button')) go(b);
      } else for (const k of n.childNodes) go(k);
    };
    for (const n of el.childNodes) go(n);
    return out;
  };
  // The champions' page, dark behind a dialog.
  const behind = () => ({
    tab: 'units',
    say: say(),
    count: '',
    cards: allUnits().map(u => champ(u.c)),
  });
  const say = () => byId('fsay').textContent;
  const slot = b => {
    const s = b.querySelector('small'),
      col = b.style.getPropertyValue('--grc');
    return {
      k: b.dataset.q || '',
      name: b.getAttribute('aria-label') || b.title || '',
      ...(s?.textContent && !b.classList.contains('bare') ? { sub: wordsIn(s) } : {}),
      ...(b.hasAttribute('data-gr') ? { col } : {}),
      ...(b.classList.contains('on') ? { on: true } : {}),
      ...(b.classList.contains('held') ? { held: true } : {}),
      ...(b.classList.contains('bare') ? { bare: true, pic: 'slot:' + b.dataset.q } : {}),
    };
  };
  const itemOf = it => (it ? (it.b ? 'item:' + it.b : 'kind:' + it.k) : '');
  const champ = (c, more = {}) => ({
    c: who(c),
    signs: [RI[c.role], ...(c.el ? [ELS[c.el].e] : []), ...(c.grief ? ['🖤'] : [])],
    ...more,
  });
  Object.assign(window, {
    behind,
    rich,
    wordsIn,
    tap,
    card,
    parts,
    say,
    slot,
    itemOf,
    champ,
    picOf: pic,
  });
};
