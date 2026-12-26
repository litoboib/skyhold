// The first screens a player meets: the start screen and what it says about the saved town, the
// page that asks for a sideways phone, making a hero, and the sound.
const { withPage, newGame, reloadWith, started, frames, ok, eq } = require('./lib');

const SMALL = { width: 640, height: 360 },
  LARGE = { width: 844, height: 390 };
const phone = viewport => ({ viewport, touch: true, seed: 'first' });
// The largest text in Settings.
const largest = page =>
  page.evaluate(() => {
    SET.ts = 1.3;
    applyTextSize();
  });

module.exports = {
  'the guide on the start screen never talks behind the Town button, at the largest text too': () =>
    withPage(phone(LARGE), async page => {
      const under = () =>
        page.evaluate(() =>
          Object.keys(TEXT)
            .filter(k => k.startsWith('tip.'))
            .filter(k => {
              byId('lsay').textContent = t(k, {
                max: 3,
                n: 2,
                left: '47h 59m',
                level: 100,
                zone: 'Whispering Woods',
                building: 'Apothecary',
              });
              const say = byId('lsay').getBoundingClientRect();
              return say.bottom > byId('town').getBoundingClientRect().top;
            }),
        );
      const seen = {};
      for (const ts of [1, 1.3]) {
        await page.evaluate(ts => {
          SET.ts = ts;
          applyTextSize();
        }, ts);
        for (const size of [LARGE, SMALL]) {
          await page.setViewportSize(size);
          seen[`${size.width}, text ${ts}`] = await under();
        }
      }
      eq(
        seen,
        { '844, text 1': [], '640, text 1': [], '844, text 1.3': [], '640, text 1.3': [] },
        'tips behind the button',
      );
    }),
  'word about the saved town reads in full, and the menu under it stays on the screen': () =>
    withPage(phone(SMALL), async page => {
      await largest(page);
      // What was drawn over the middle of each line of el, if anything was.
      const readable = (id, line) =>
        page.evaluate(
          ([id, line]) => {
            const e = byId(id),
              r = document.createRange();
            e.textContent = t(line);
            const box = e.closest('[role=alert]');
            box.hidden = false;
            r.selectNodeContents(e);
            const say = byId('lsay').getBoundingClientRect(),
              me = box.getBoundingClientRect();
            return [
              [...r.getClientRects()].every(l =>
                box.contains(document.elementFromPoint(l.left + l.width / 2, l.top + l.height / 2)),
              ),
              !say.width || say.top >= me.bottom,
            ];
          },
          [id, line],
        );
      eq(await readable('lnote', 'save.newer'), [true, true], 'the note, clear of the guide');
      await page.evaluate(() => (byId('lnote').hidden = true));
      eq(await readable('save-message', 'save.warning.changed'), [true, true], 'the warning');
      await frames(page, 3); // (the screen makes room for it as the next picture is drawn)
      const r = await page.evaluate(() => {
        const box = q => document.querySelector(q).getBoundingClientRect(),
          say = box('#lsay');
        return [
          document.documentElement.scrollHeight <= innerHeight,
          box('.lnav').bottom <= innerHeight,
          !say.width || say.bottom <= box('#town').top,
        ];
      });
      eq(r, [true, true, true], 'nothing pushed off, the guide not behind the Town button');
    }),
  'the name on the start screen is clear of the stores, the notes and the buttons': () =>
    withPage(phone(SMALL), async page => {
      // What touches the name, buttons a tap does not reach, and a page longer than the screen.
      const wrong = () =>
        page.evaluate(() => {
          const shown = q => [...document.querySelectorAll(q)].filter(e => e.checkVisibility()),
            box = e => e.getBoundingClientRect(),
            meet = (a, b) =>
              a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
            // (with a little air above and below: letters right against a box read as one)
            b0 = box(byId('brand')),
            name = new DOMRect(b0.x, b0.y - 2, b0.width, b0.height + 4),
            out = shown('#lobby :is(.lchip, .lbadge, .lnote, #lsay, button), #tripchip')
              .filter(e => meet(name, box(e)))
              .map(e => 'the name meets ' + (e.id || e.textContent.trim()));
          for (const b of shown('#lobby button, #tripchip')) {
            const r = box(b),
              x = r.left + r.width / 2,
              y = r.top + r.height / 2;
            if (
              [0, -14, 14].some(
                d =>
                  !b.contains(document.elementFromPoint(x + d, y)) ||
                  !b.contains(document.elementFromPoint(x, y + d)),
              )
            )
              out.push('no tap reaches ' + (b.id || b.textContent.trim()));
          }
          if (b0.top < 0 || name.right > innerWidth) out.push('the name is cut off');
          if (document.documentElement.scrollHeight > innerHeight) out.push('the page scrolls');
          return out;
        });
      const bad = {};
      const look = async state => {
        for (const ts of [1, 1.3]) {
          await page.evaluate(ts => {
            SET.ts = ts;
            applyTextSize();
          }, ts);
          for (const size of [LARGE, { width: 1000, height: 660 }, SMALL]) {
            await page.setViewportSize(size);
            const w = await wrong();
            if (w.length) bad[`${state}, ${size.width}, text ${ts}`] = w;
          }
        }
      };
      const note = line =>
        page.evaluate(line => {
          byId('lnote').textContent = line && t(line);
          byId('lnote').hidden = !line;
        }, line);
      await look('a new town');
      await newGame(page, 3);
      await page.evaluate(() => {
        S.heroAsked = true;
        Object.assign(S.res, { wood: 12345, stone: 23456 });
        S.manaCrystals = 98765;
        SET.town = 'map';
        UI.view = 'lobby';
        draw();
      });
      await look('a started town');
      await note('save.broken');
      await look('a note about the saved town');
      await note('');
      await page.evaluate(() => {
        S.res.food = 60;
        fight(1, true);
      });
      await page.waitForFunction(() => byId('rtop').textContent);
      await page.click('#rret');
      await page.waitForSelector('#tripchip:not([hidden])');
      await page.evaluate(() => {
        UI.view = 'lobby';
        draw();
      });
      await look('a party in the Mist');
      await note('save.newer');
      await page.evaluate(() => {
        delete S.trip;
        byId('tripchip').hidden = true;
        document.body.classList.add('newer');
        byId('newest').hidden = false;
      });
      await look('a town from a newer version');
      eq(bad, {}, 'problems');
    }),
  'a phone turned upright shows only the page asking to turn it back': () =>
    withPage(phone(SMALL), async page => {
      await page.evaluate(() => askDissolve(['Doran'], () => {}));
      const shown = () =>
        page.evaluate(() =>
          [byId('turn'), byId('ask')].map(e => e.checkVisibility({ visibilityProperty: true })),
        );
      eq(await shown(), [false, true], 'sideways: a question');
      await page.setViewportSize({ width: 360, height: 640 });
      eq(await shown(), [true, false], 'upright: only the page asking to turn');
      await page.setViewportSize(SMALL);
      eq(await shown(), [false, true], 'sideways again: the question as it was');
    }),
  'a hero may be named in any alphabet, and the keyboard’s Done key puts it away': () =>
    withPage(phone(SMALL), async page => {
      await page.tap('#town');
      await page.evaluate(() => (openingChoose(), draw()));
      await page.tap('.op-cast button:nth-child(2)');
      await page.tap('[data-op=naming]');
      const why = async name => {
        await page.fill('#opname', name);
        return page.textContent('.op-why');
      };
      const names = ['Łucja', 'Şeyma', 'Анна', '美咲', 'Zoë', 'Jean-Luc', 'Ana Ríos'];
      for (const n of names) eq(await why(n), '', n);
      for (const n of ['R2D2', 'a--b', '<b>', '😀', '-Bo'])
        ok(/letters only/.test(await why(n)), n + ' is refused');
      await page.fill('#opname', 'Łucja');
      await page.focus('#opname');
      await page.keyboard.press('Enter');
      eq(await page.evaluate(() => document.activeElement?.id || ''), '', 'the keyboard is away');
      await page.tap('[data-op=named]');
      await page.waitForTimeout(600); // (a tap right after another on the same spot chooses nobody)
      await page.tap('[data-op=take]');
      eq(await page.evaluate(() => S.champs[0].name), 'Łucja', 'the hero');
    }),
  '“Not now” holds for this town only: a new town asks for its hero again': () =>
    withPage(phone(SMALL), async page => {
      const asks = () =>
        page.evaluate(() => (draw(), !!document.querySelector('#hero:not([hidden])')));
      // (A town from before there were heroes.)
      await page.evaluate(() => summon());
      await page.tap('#town');
      await page.waitForSelector('#hero:not([hidden])');
      await page.evaluate(() => document.querySelector('[data-h=later]').click());
      eq(await asks(), false, 'the same town does not ask twice');
      await page.evaluate(() => (foundTown(), summon(), draw()));
      eq(await asks(), true, 'the next such town asks');
      await page.evaluate(() => foundTown());
      eq(
        await page.evaluate(() => (draw(), !!document.querySelector('#opening:not([hidden])'))),
        true,
        'a new town asks by its opening',
      );
    }),
  'a question asked right after another still takes its yes': () =>
    withPage(phone(SMALL), async page => {
      await page.evaluate(() => {
        askDissolve(['Doran'], () => {});
        closeAsk();
        askDissolve(['Berit'], () => (window.gone = 'Berit'));
      });
      await page.waitForTimeout(700); // it ignores taps meant for the button underneath
      await page.tap('#ask [data-ask=yes]');
      eq(await page.evaluate(() => window.gone), 'Berit', 'the yes counted');
    }),
  'the time left on the start screen goes down while it is open': () =>
    withPage({ ...phone(SMALL), clock: true }, async page => {
      const says = () => page.textContent('#lbreak');
      await page.evaluate(() => {
        S.heroAsked = true;
        summon();
      });
      // Every half minute, not only when an hour strikes in town (then every screen is drawn again).
      const said = [await says()];
      for (let i = 0; i < 4; i++) {
        await page.clock.fastForward(30000);
        said.push(await says());
      }
      ok(
        said.every(x => /Dungeon break in \d+d \d+h \d+m$/.test(x)),
        said[0],
      );
      eq(new Set(said).size, 5, 'different every time: ' + said.join(', '));
    }),
  'every choice in Settings is still there the next time': () =>
    withPage(phone(SMALL), async page => {
      const shown = () =>
        page.evaluate(() => [
          ...[...document.querySelectorAll('[data-vol]')].map(e => e.value),
          ...['smute', 'sanim', 's3d'].map(id => byId(id).checked),
          byId('sgfx').value,
          byId('sts').value,
        ]);
      const opened = async () => {
        await page.tap('#lset');
        return shown();
      };
      eq(await opened(), ['80', '60', '80', false, true, true, 'auto', '1'], 'as it comes');
      for (const [k, v] of [
        ['master', '35'],
        ['music', '10'],
        ['sfx', '0'],
      ])
        await page.fill(`[data-vol=${k}]`, v);
      await page.selectOption('#sgfx', 'low'); // (greyed out once 3D is off)
      for (const id of ['smute', 'sanim', 's3d']) await page.tap('#' + id);
      await page.selectOption('#sts', '1.3');
      const chosen = ['35', '10', '0', true, false, false, 'low', '1.3'];
      eq(await shown(), chosen, 'chosen');
      await page.tap('#sdone');
      await page.reload();
      await started(page);
      eq(await opened(), chosen, 'after a reload');
      eq(
        await page.evaluate(() => [
          document.documentElement.classList.contains('noanim'),
          getComputedStyle(document.documentElement).getPropertyValue('--ts'),
        ]),
        [true, '1.3'],
        'and in force at once',
      );
    }),
  'after a phone call the sound comes back with the next tap': () =>
    withPage(
      {
        ...phone(SMALL),
        init: () => {
          // A phone's sound, as an iPhone leaves it when a call comes in.
          window.woken = 0;
          window.AudioContext = class {
            state = 'interrupted';
            currentTime = 0;
            resume() {
              window.woken++;
              this.state = 'running';
              return Promise.resolve();
            }
            createOscillator() {
              return { frequency: {}, connect: x => x, start() {}, stop() {} };
            }
            createGain() {
              return {
                gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
                connect() {},
              };
            }
          };
        },
      },
      async page => {
        await page.tap('#lset');
        eq(await page.evaluate(() => window.woken), 1, 'the sound was started again');
      },
    ),
  'the crash screen’s last button is as easy to tap as the others': () =>
    withPage({ ...phone(SMALL), allowErrors: true }, async page => {
      await largest(page);
      await page.evaluate(() => {
        setTimeout(() => {
          throw new Error('test explosion');
        });
      });
      await page.waitForSelector('.crash');
      const r = await page.evaluate(() => {
        const b = document.querySelector('#crkeep');
        b.scrollIntoView({ block: 'nearest' });
        const q = b.getBoundingClientRect();
        return [
          q.height >= 40,
          q.bottom <= innerHeight,
          parseFloat(getComputedStyle(b).fontSize) > 16,
        ];
      });
      eq(r, [true, true, true], 'tall enough, on the screen, larger text');
    }),
  ...Object.fromEntries(
    [
      ['a battle', 'town'],
      ["the town's defense", 'break'],
    ].map(([what, mode]) => [
      what + ' waits while the phone is held upright, and then goes on as if nothing happened',
      async () => {
        // The same goblin town fight, or dungeon break, twice: once with a while upright in the middle.
        // The test hands out the frames itself, so both fights are made of exactly the same steps.
        const fought = async (mode, turn) => {
          let seen;
          await withPage(phone(SMALL), async page => {
            await page.evaluate(mode => {
              SET.gfx = 'high';
              SET.t3d = false;
              S.heroAsked = true;
              summon();
              let due = [],
                now = performance.now();
              window.requestAnimationFrame = f => due.push(f);
              window.frames16 = n => {
                while (n--) {
                  const run = due;
                  due = [];
                  now += 16;
                  run.forEach(f => f(now));
                }
              };
              if (mode === 'break') {
                S.breakQ = 1;
                startDefense();
                byId('rgo').click();
              } else {
                fight(1);
                const g = R.gobs[0];
                // Beside the first goblin, so the fight is on at once.
                R.units.forEach((u, i) => ((u.x = g.x + 20 + i * 4), (u.y = g.y)));
              }
              R.last = now;
            }, mode);
            const frames = n =>
              page.evaluate(n => {
                window.frames16(n);
                return JSON.stringify([
                  R.t,
                  R.over,
                  R.units.map(u => [u.name, u.x, u.y, u.hp, u.mp, u.cd, !!u.dead]),
                  R.gobs.map(g => [g.x, g.y, g.hp, !!g.dead]),
                ]);
              }, n);
            const before = await frames(250);
            if (turn) {
              await page.setViewportSize({ width: 360, height: 640 });
              ok((await frames(600)) === before, mode + ': nothing moved, was hurt or healed');
              await page.setViewportSize(SMALL);
            }
            seen = await frames(400);
            ok(seen !== before, mode + ': it goes on');
          });
          return seen;
        };
        ok((await fought(mode, true)) === (await fought(mode, false)), mode + ': the same fight');
      },
    ]),
  ),
  ...Object.fromEntries(
    [
      [
        'a trip being watched waits while the phone is upright, and the whole world waits with it',
        1,
      ],
      ['a paused trip stays paused while the phone is upright and after', 0],
    ].map(([name, speed]) => [
      name,
      async () => {
        // The same trip twice, once with a while upright. The test moves the phone's clock itself.
        const out = async turn => {
          let seen;
          await withPage(phone(SMALL), async page => {
            await page.evaluate(speed => {
              SET.gfx = 'high';
              SET.t3d = false;
              S.heroAsked = true;
              summon();
              S.res.food = 60;
              let due = [],
                now = performance.now(),
                date = Date.UTC(2026, 5, 1, 8);
              Date.now = () => date;
              setWorld(date);
              window.requestAnimationFrame = f => due.push(f);
              window.frames16 = n => {
                while (n--) {
                  const run = due;
                  due = [];
                  now += 16;
                  date += 16;
                  run.forEach(f => f(now));
                }
              };
              fight(1, {});
              R.last = now;
              R.speed = speed;
            }, speed);
            const frames = n =>
              page.evaluate(n => {
                window.frames16(n);
                worldNow();
                return JSON.stringify([
                  S.wt,
                  S.res,
                  S.manaCrystals,
                  S.portal,
                  R.speed,
                  R.t,
                  R.units.map(u => [u.name, u.x, u.y, u.hp, u.mp, u.hunger, !!u.dead]),
                  R.gobs.map(g => [g.x, g.y, g.hp, !!g.dead]),
                ]);
              }, n);
            const before = await frames(200);
            if (turn) {
              await page.setViewportSize({ width: 360, height: 640 });
              ok((await frames(600)) === before, 'nothing moved, and no time went by');
              await page.setViewportSize(SMALL);
            }
            seen = await frames(400);
            eq(seen !== before, speed > 0, 'it goes on, unless it was paused');
          });
          return seen;
        };
        ok((await out(true)) === (await out(false)), 'the same trip, at the same hour');
      },
    ]),
  ),
  'a town from a newer version does not open: only the newest version can be fetched': () =>
    withPage({ ...phone(SMALL), allowErrors: true }, async page => {
      await newGame(page, 2);
      await largest(page);
      const raw = await page.evaluate(() => {
        saveSet();
        save();
        const s = JSON.parse(localStorage.getItem('skyhold'));
        s.v = SAVE_V + 1;
        return JSON.stringify(s) + ' '; // (not as this version would write it)
      });
      await reloadWith(page, raw);
      const kept = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
      const all = await kept();
      ok(all.includes(JSON.stringify(raw)), 'the town is there');
      const seen = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('body button')]
            .filter(b => b.checkVisibility({ visibilityProperty: true }))
            .map(b => b.id),
        );
      eq(await seen(), ['newest', 'lset'], 'what can be tapped');
      await page.evaluate(() => {
        for (const id of ['town', 'tu', 'ts', 'reset']) byId(id).click();
        document.querySelectorAll('.lnav button').forEach(b => b.click());
        document.querySelector('#ask [data-ask=yes]')?.click();
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('pagehide'));
        save();
        // Word of a save from the page that was left, coming in late.
        window.dispatchEvent(new StorageEvent('storage', { key: 'skyhold', newValue: '{}' }));
      });
      eq(
        [await seen(), await page.isHidden('#game'), await page.isHidden('#stopped')],
        [['newest', 'lset'], true, true],
        'no way in',
      );
      const fits = () =>
        page.evaluate(() => {
          const n = byId('lnote').getBoundingClientRect(),
            b = byId('newest').getBoundingClientRect();
          return n.bottom <= b.top && b.bottom <= innerHeight && b.right <= innerWidth;
        });
      const says = async part => {
        await page.waitForFunction(p => byId('lnote').textContent.includes(p), part);
        ok(await fits(), 'the words and the button fit: ' + part);
      };
      for (const size of [LARGE, SMALL]) {
        await page.setViewportSize(size);
        await says('Get the newest version');
      }
      // The website's answer, for the button alone.
      let answer = r => r.abort();
      await page.route(page.url(), r =>
        r.request().isNavigationRequest() ? r.continue() : answer(r),
      );
      await page.tap('#newest');
      await says('No connection');
      answer = r => r.fulfill({ contentType: 'text/html', body: 'Welcome to the hotel' });
      await page.tap('#newest');
      await says('No connection');
      ok(await page.isEnabled('#newest'), 'it can be tried again');
      eq(await kept(), all, 'the saved town, byte for byte');
      // A good answer: the game loads again.
      // (Another build than this one, or the button rightly says there is nothing newer.)
      const own = await page.evaluate(() => BUILD.commit);
      answer = async r => {
        const got = await r.fetch(),
          body = await got.text();
        await r.fulfill({ response: got, body: own ? body.replaceAll(own, '0000000') : body });
      };
      await page.evaluate(() => (window.before = true));
      await page.tap('#newest');
      await page.waitForFunction(() => !window.before);
      await started(page);
      eq(await kept(), all, 'and after the reload');
    }),
  'a new version is offered beside the Town button, clear of everything on the start screen': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 3);
      await page.evaluate(() => {
        S.heroAsked = true;
        Object.assign(S.res, { wood: 12345, stone: 23456 });
        S.manaCrystals = 98765;
        UI.view = 'lobby';
        draw();
      });
      ok(!(await page.isVisible('#lnew')), 'nothing new, nothing said');
      await page.evaluate(() => newestReady());
      eq(
        await page.evaluate(() => byId('lnew').innerText.split('\n').filter(Boolean)),
        ['New version ready', 'Tap to restart'],
        'the words',
      );
      const cdp = await page.context().newCDPSession(page),
        bad = {};
      // (The phone's own letters show until the game's have loaded, and are wider.)
      for (const font of ['', 'sans-serif'])
        for (const notch of [0, 44])
          for (const ts of [1, 1.3])
            for (const size of [LARGE, SMALL]) {
              await cdp.send('Emulation.setSafeAreaInsetsOverride', {
                insets: { top: 0, right: notch, bottom: notch / 2, left: notch },
              });
              await page.setViewportSize(size);
              const wrong = await page.evaluate(
                ([ts, font]) => {
                  byId('lnew').style.fontFamily = font;
                  SET.ts = ts;
                  applyTextSize();
                  const box = id => byId(id).getBoundingClientRect(),
                    b = box('lnew'),
                    out = ['town', 'lset', 'lres', 'lbreak', 'journal-open'].filter(id => {
                      const o = box(id);
                      return (
                        b.left < o.right && o.left < b.right && b.top < o.bottom && o.top < b.bottom
                      );
                    });
                  // The guide's tips end above the Town button (the first case), so above this too.
                  if (b.top < box('town').top) out.push('taller than the Town button');
                  if (b.bottom > document.querySelector('.lnav').getBoundingClientRect().top)
                    out.push('over the menu');
                  return out;
                },
                [ts, font],
              );
              if (wrong.length)
                bad[`${size.width}, text ${ts}, notch ${notch}, ${font || 'game font'}`] = wrong;
            }
      eq(bad, {}, 'what it lies over');
    }),
  'in the town, a dot on the Lobby tab leads to the new version on the start screen': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 3);
      await page.evaluate(() => {
        S.heroAsked = true;
        SET.town = 'map';
        draw();
      });
      ok(!(await page.isVisible('#tldot')), 'nothing new, no dot');
      await page.evaluate(() => newestReady());
      for (const ts of [1, 1.3])
        for (const size of [LARGE, SMALL]) {
          await page.setViewportSize(size);
          const seen = await page.evaluate(ts => {
            SET.ts = ts;
            applyTextSize();
            const dot = byId('tldot').getBoundingClientRect(),
              words = document.createRange();
            words.selectNodeContents(document.querySelector('#tl span'));
            return [
              document.elementFromPoint(dot.left + dot.width / 2, dot.top + dot.height / 2)?.id,
              dot.left >= 0 && dot.top >= 0,
              [...words.getClientRects()].every(r => r.right <= dot.left || r.top >= dot.bottom),
            ];
          }, ts);
          eq(seen, ['tldot', true, true], `drawn, clear of the word: ${size.width}, text ${ts}`);
        }
      await page.tap('#tl');
      ok(await page.isVisible('#lnew'), 'the offer');
    }),
  'the installed app asks for a new version when you come back to it, and every half hour in view':
    () =>
      withPage(
        {
          ...phone(SMALL),
          clock: true,
          // As in the installed app: its manifest, and a helper that counts how often it is asked.
          init: () => {
            window.asked = 0;
            const update = async () => void window.asked++;
            Object.defineProperty(navigator, 'serviceWorker', {
              value: { addEventListener() {}, getRegistration: async () => ({ update }) },
            });
            new MutationObserver((_, me) => {
              if (!document.head) return;
              me.disconnect();
              const link = document.createElement('link');
              link.rel = 'manifest';
              document.head.append(link);
            }).observe(document, { childList: true, subtree: true });
          },
        },
        async page => {
          const turns = hidden =>
            page.evaluate(async hidden => {
              Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
              document.dispatchEvent(new Event('visibilitychange'));
              await new Promise(r => queueMicrotask(r));
              return window.asked;
            }, hidden);
          eq(await page.evaluate(() => window.asked), 0, 'opening it asks by itself (the browser)');
          eq(await turns(true), 0, 'put away');
          await page.clock.fastForward('31:00');
          eq(await turns(true), 0, 'nobody is looking');
          eq(await turns(false), 1, 'back again');
          await page.clock.fastForward('31:00');
          await page.waitForFunction(() => window.asked === 2);
        },
      ),
  'a new version waits for a battle or a trip to end, and never costs the town anything': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 3);
      // Taps the offer, seen or not. Whether the game started again shows by the mark `same`.
      const tap = () => page.evaluate(() => byId('lnew').click());
      const start = () =>
        page.evaluate(() => {
          UI.view = 'lobby';
          draw();
          const shown = !byId('lnew').hidden;
          return shown === !byId('tldot').hidden ? shown : 'the dot says otherwise';
        });
      await page.evaluate(() => {
        window.same = true;
        S.heroAsked = true;
        SET.town = 'map';
        fight(1);
        R.speed = 0;
        newestReady();
      });
      eq(await start(), false, 'in a battle');
      await tap();
      await page.evaluate(() => {
        raidFinish(true);
        raidClose();
        S.res.food = 60;
        fight(1, {});
        tripLeave();
      });
      eq(await start(), false, 'with a party in the Mist');
      await tap();
      await page.evaluate(() => {
        for (const u of trip().units) u.hp = u.max = 1e6;
        trip().t = trip().mist.duration;
        S.wt += 1e4;
        tripTick();
      });
      await page.click('#tripdlg [data-trip=close]');
      ok(await page.isVisible('#lnew'), 'they are home: it is offered');
      // The phone cannot save: a restart would lose what was done since the last time it could.
      await page.evaluate(() => {
        S.res.wood = 71;
        window.keep = Storage.prototype.setItem;
        Storage.prototype.setItem = () => {
          throw new Error('full');
        };
      });
      await page.tap('#lnew');
      ok(await page.isVisible('#save-warning'), 'it says why');
      await page.waitForTimeout(300);
      ok(await page.evaluate(() => window.same), 'the game never restarted by itself');
      await page.evaluate(() => (Storage.prototype.setItem = window.keep));
      // A weak signal: the game's page takes a moment to come.
      await page.route(page.url(), async r => {
        await new Promise(yes => setTimeout(yes, 500));
        await r.continue();
      });
      const said = page.waitForFunction(
        () => byId('lnew').disabled && byId('lnew').innerText.includes('Restarting…'),
      );
      await page.tap('#lnew', { noWaitAfter: true });
      await said;
      await page.waitForFunction(() => !window.same);
      await started(page);
      eq(await page.evaluate(() => S.res.wood), 71, 'the town as it was');
      ok(!(await page.isVisible('#lnew')), 'and nothing more to offer');
    }),
  'abandoning the town asks first, and a double tap never does it': () =>
    withPage(phone(SMALL), async page => {
      await page.evaluate(() => {
        SET.town = 'map';
        S.heroAsked = true;
        summon();
        while (allC().length > 2) allC()[2] === S.champs[2] ? S.champs.pop() : S.bench.pop();
        UI.view = 'game';
        UI.tab = 'town';
        UI.msel = 'chamber';
        draw();
      });
      const towns = () => page.evaluate(() => [allC().length, (S.towns || []).length]);
      const button = '[data-act=found]';
      await page.evaluate(q => {
        document.querySelector(q).click();
        document.querySelector(q).click();
        document.querySelector('#ask [data-ask=yes]').click();
      }, button);
      eq(await towns(), [2, 0], 'a double tap');
      await page.waitForTimeout(700); // the question ignores taps meant for the button underneath
      await page.tap('#ask [data-ask=no]');
      eq(await towns(), [2, 0], 'no');
      await page.evaluate(q => document.querySelector(q).click(), button);
      await page.waitForTimeout(700);
      await page.tap('#ask [data-ask=yes]');
      eq(await towns(), [0, 1], 'yes: a new town');
    }),
  'the Mist follows the text size: packing for it, and out there, with nothing over anything': () =>
    withPage({ ...phone(LARGE), seed: 'bell' }, async page => {
      await page.evaluate(() => {
        SET.t3d = false;
        S.heroAsked = true;
        summon();
        S.res.food = 60;
        UI.view = 'game';
        UI.tab = 'town';
        SET.town = 'map';
      });
      const sizes = list =>
        page.evaluate(
          list =>
            [1, 1.3].map(ts => {
              SET.ts = ts;
              applyTextSize();
              return list.map(q =>
                parseFloat(getComputedStyle(document.querySelector(q)).fontSize),
              );
            }),
          list,
        );
      const grown = async list => {
        const [usual, large] = await sizes(list);
        eq(
          list.filter((q, i) => large[i] < usual[i] * 1.29),
          [],
          'too small still at the largest text',
        );
      };
      await page.evaluate(() => {
        act('contracts');
        draw();
      });
      for (const a of ['pack-frost', 'pack-contract-rescue']) await page.click(`[data-act="${a}"]`);
      await grown(['.mistChoices button', '.mistPosting small', '.packForecast', '.packTips']);
      await page.click('[data-act="mist"]');
      await page.evaluate(() => {
        const c = R.mist.contract;
        c.x = R.lead.x;
        c.y = R.lead.y;
        byItself(R, false);
        R.speed = 0;
        raidHud(true);
        byId('rpack').click();
        document.querySelector('[data-ptab=made]').click();
      });
      await grown(['#rcontract b', '#rrecipes .recipeList span', '#rrecipes .psup', '#rpack']);
      for (const size of [LARGE, SMALL]) {
        await page.setViewportSize(size);
        const at = size.width + ' wide';
        const r = await page.evaluate(() => {
          const box = q => document.querySelector(q).getBoundingClientRect(),
            clipped = [...document.querySelectorAll('#rrecipes .recipeList button')].filter(
              b => b.scrollHeight > b.clientHeight + 1,
            ).length;
          const p = byId('rrecipes'),
            pack = p.scrollWidth <= p.clientWidth && box('#rpackx').right <= innerWidth;
          byId('rpack').click();
          raidHud();
          return { clipped, pack };
        });
        // (What is under the strip along the top moves as the next picture is drawn.)
        await frames(page, 3);
        const under = await page.evaluate(() => {
          const box = q => document.querySelector(q).getBoundingClientRect(),
            job = box('#rtop').bottom <= box('#rcontract').top,
            bar = [...document.querySelectorAll('.rbar button')].every(
              b => !b.offsetWidth || b.getBoundingClientRect().right <= innerWidth,
            );
          byId('rpack').click();
          document.querySelector('[data-ptab=made]').click();
          return { job, bar };
        });
        eq({ ...r, ...under }, { clipped: 0, pack: true, job: true, bar: true }, at);
      }
    }),
};
