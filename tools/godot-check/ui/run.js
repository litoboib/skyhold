// Runs the screens of godot/ui by themselves, before (and beside) the whole game: in a project made for
// it outside the repository, so that nothing Godot writes lands here.
//   node tools/godot-check/ui/run.js check                         every screen at every size: what is wrong
//   node tools/godot-check/ui/run.js play                          days of a real new town, by a finger's touches
//   node tools/godot-check/ui/run.js play battles                  a defense, losses, trips into the Mist: the same way
//   node tools/godot-check/ui/run.js play rooms                    the rooms inside the buildings
//   node tools/godot-check/ui/run.js play works                    rain, a festival and ruins, in the streets
//   node tools/godot-check/ui/run.js play sounds                   what is heard, and when
//   node tools/godot-check/ui/run.js play audit                    the clock, a trip and a defense at once, a lifted thumb
//   node tools/godot-check/ui/run.js play review                   what a review found: jail, work, a look unsaved, 3D
//   node tools/godot-check/ui/run.js play killed                   killed the moment someone falls, and opened again
//   node tools/godot-check/ui/run.js town <folder>                 the real game as a web page, to try the town
//   node tools/godot-check/ui/run.js phone <file.apk> <number> [x86_64]   an Android trial, which tells how far it comes
//   node tools/godot-check/ui/run.js faults                        does the check find planted faults?
//   node tools/godot-check/ui/run.js touches                       fingers on the battle's controls
//   node tools/godot-check/ui/run.js shots <folder> [size] [names]  pictures of them
//   node tools/godot-check/ui/run.js web <folder>                  a web page to try them on a phone
// Godot 4.8 for Linux is found by GODOT, or at ~/godot/godot.
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn, spawnSync } = require('child_process');
const root = path.resolve(__dirname, '../../..'),
  godot = process.env.GODOT || path.join(os.homedir(), 'godot/godot'),
  work = process.env.SKYHOLD_UI_WORK || path.join(os.tmpdir(), 'skyhold-ui');
const SIZES = ['640x360', '844x390', '840x640'],
  TEXT = [1, 1.3],
  PART = 32 * 1024 * 1024; // of the game file, before it is packed

// Copies what changed; drops what is gone.
function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  const names = new Set(fs.readdirSync(from));
  for (const n of fs.readdirSync(to))
    if (!names.has(n.replace(/\.(import|uid)$/, '')))
      fs.rmSync(path.join(to, n), { recursive: true });
  for (const n of names) {
    const a = path.join(from, n),
      b = path.join(to, n);
    if (fs.statSync(a).isDirectory()) copy(a, b);
    else if (!fs.existsSync(b) || !fs.readFileSync(a).equals(fs.readFileSync(b)))
      fs.copyFileSync(a, b);
  }
}
function prepare() {
  copy(path.join(root, 'godot/ui'), path.join(work, 'ui'));
  copy(path.join(__dirname, 'demo'), path.join(work, 'demo'));
  fs.copyFileSync(path.join(__dirname, 'samples.json'), path.join(work, 'samples.json'));
  fs.writeFileSync(
    path.join(work, 'project.godot'),
    // (The game's own settings; only what it opens with is ours.)
    fs
      .readFileSync(path.join(root, 'godot/project.godot'), 'utf8')
      .replace(/run\/main_scene=.*/, 'run/main_scene="res://demo/demo.tscn"'),
  );
  fs.writeFileSync(
    path.join(work, 'export_presets.cfg'),
    `[preset.0]
name="Web"
platform="Web"
runnable=true
export_filter="all_resources"
include_filter="samples.json"
export_path=""
exclude_filter=""
[preset.0.options]
variant/thread_support=false
html/canvas_resize_policy=2
html/head_include="<meta name=\\"viewport\\" content=\\"width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no\\">"
`,
  );
  const r = spawnSync(godot, ['--headless', '--path', work, '--import'], { encoding: 'utf8' }),
    bad = (r.stdout + r.stderr).split('\n').filter(l => /ERROR|Parse Error|at: /.test(l));
  if (bad.length) console.log(bad.join('\n'));
}
let next = 90;
// A screen of its own for each run. (One that was stopped hard leaves its lock behind.)
const free = () => {
  while (fs.existsSync(`/tmp/.X${next}-lock`)) next++;
  return String(next++);
};
const running = new Set();
for (const end of ['SIGTERM', 'SIGINT'])
  process.on(end, () => {
    for (const stop of [...running]) stop();
    process.exit(1);
  });
// One run of the screens in a window of that size. (Never --headless: there every window is 64x64.)
const show = (size, args, of = ['--path', work]) =>
  new Promise(done => {
    const all = [
        ...of,
        '--resolution',
        size,
        '--audio-driver',
        'Dummy',
        '--fixed-fps',
        '60',
        '--rendering-driver',
        'opengl3',
        '--',
        ...args,
      ],
      p = spawn('xvfb-run', ['-n', free(), '-s', `-screen 0 ${size}x24`, godot, ...all], {
        env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1' },
        detached: true, // (so that its screen can be stopped with it)
      });
    let said = '';
    const stop = () => {
      if (running.delete(stop)) process.kill(-Number(p.pid));
    };
    running.add(stop);
    for (const s of [p.stdout, p.stderr])
      s.on('data', d => {
        said += d;
        // A script that does not load would leave an empty window open for ever.
        if (/Parse Error|Compile Error|Failed to load script/.test(said)) setTimeout(stop, 1500);
      });
    p.on('close', code => {
      running.delete(stop);
      done({ code, said });
    });
  });
const useful = said =>
  said
    .split('\n')
    .filter(
      l =>
        l.trim() &&
        !/^Godot Engine|V-Sync|vsync|was leaked|_free_rids|core\/object\/object.cpp|^OpenGL API|^\s*$|leaked at exit|at: clear \(core|ObjectDB|still in use|Dummy|GDScript backtrace/.test(
          l,
        ),
    )
    .join('\n');
// Days of town, or the battles, in the real game (godot/ itself, with its models and data made: godot/README.md).
const play = async (size, called = 'play', more = []) => {
  const script = path.resolve(__dirname, `real/${called}.gd`),
    game = ['--path', path.join(root, 'godot'), '-s', script];
  const { code, said } = await show(size, [`size=${size}`, 'days=3', ...more], game);
  // (Any error is a fault: the phone counts them all. What Godot has left over as it closes is not one.)
  const faults = said
    .split('\n')
    .filter(l => /ERROR/.test(l) && !/leaked|still in use at exit/.test(l));
  return { code: code || faults.length ? 1 : 0, said };
};
// The real game as a web page. The game file goes packed (half as large), and the page unpacks it as it comes.
function town(folder) {
  fs.mkdirSync(folder, { recursive: true });
  const page = path.join(folder, 'index.html'),
    pack = path.join(folder, 'index.pck');
  const r = spawnSync(
    godot,
    [
      '--headless',
      '--path',
      path.resolve(__dirname, '../../../godot'),
      '--export-release',
      'Web',
      page,
    ],
    { encoding: 'utf8' },
  );
  const wrong = (r.stdout + r.stderr).split('\n').filter(l => /ERROR/.test(l));
  if (wrong.length) console.log(wrong.join('\n'));
  // In parts, each packed by itself: where such a page is kept, a file may be 32 MiB at the most.
  const all = fs.readFileSync(pack),
    parts = [];
  for (const f of fs.readdirSync(folder))
    if (/^index\.pck/.test(f)) fs.rmSync(path.join(folder, f));
  for (let at = 0; at < all.length; at += PART) {
    parts.push(`index.pck.${parts.length + 1}.gz`);
    const packed = require('zlib').gzipSync(all.subarray(at, at + PART), { level: 9 });
    fs.writeFileSync(path.join(folder, parts.at(-1)), packed);
    console.log(`${parts.at(-1)}: ${(packed.length / 1048576).toFixed(1)} MiB`);
  }
  const about =
    'A trial of the Skyhold town in its new engine, for a phone held sideways: begin a new town, choose a ' +
    'champion, walk through Stonebridge in 3D, talk with people, build, hire, and look at champions, inventory, ' +
    'store, journal and map. Fight the goblin town and send a party into the Mist. Dark iron and gold look.';
  const unpack = `<script>{
const plain = window.fetch;
window.fetch = async (what, how) => {
  if (!String(what?.url ?? what).endsWith('.pck')) return plain(what, how);
  const came = await Promise.all(${JSON.stringify(parts)}.map(p => plain(p, how))), bad = came.find(c => !c.ok);
  if (bad) return bad;
  const { readable, writable } = new TransformStream();
  (async () => {
    for (const c of came) {
      // (A host may have unpacked it on the way already.)
      const [peek, all] = c.body.tee(), look = peek.getReader(), { value } = await look.read();
      look.cancel();
      const plainly = value[0] === 0x1f && value[1] === 0x8b ? all.pipeThrough(new DecompressionStream('gzip')) : all;
      await plainly.pipeTo(writable, { preventClose: true });
    }
    await writable.close();
  })().catch(e => writable.abort(e));
  return new Response(readable);
};
}</script>`;
  fs.writeFileSync(
    page,
    fs
      .readFileSync(page, 'utf8')
      .replace(
        /<title>[^<]*<\/title>/,
        `<title>Skyhold town trial</title><meta name="claude:search" content="${about}">${unpack}`,
      ),
  );
  console.log(fs.readdirSync(folder).join(' '));
}
// The .apk made smaller (squeeze.py), and signed anew with the key Godot signed it with, as its settings name it.
function squeeze(file) {
  const home = path.join(os.homedir(), '.config/godot'),
    from = fs.readdirSync(home).find(f => /^editor_settings-4.*\.tres$/.test(f)) || '',
    set = fs.readFileSync(path.join(home, from), 'utf8'),
    of = (/** @type {string} */ k) =>
      (set.match(new RegExp(`export/android/${k} = "([^"]*)"`)) || ['', ''])[1],
    kits = path.join(of('android_sdk_path'), 'build-tools'),
    kit = path.join(kits, fs.readdirSync(kits).sort().at(-1) || ''),
    small = file + '.small',
    run = (/** @type {string} */ what, /** @type {string[]} */ ...with_) => {
      const r = spawnSync(what, with_, { encoding: 'utf8' });
      if (r.status) throw new Error(`${path.basename(what)}: ${r.stdout}${r.stderr}`);
    };
  run('python3', '-I', path.join(__dirname, 'squeeze.py'), file, small);
  run(path.join(kit, 'zipalign'), '-f', '4', small, file);
  fs.unlinkSync(small);
  run(
    path.join(kit, 'apksigner'),
    ...['sign', '--ks', of('debug_keystore'), '--ks-key-alias', of('debug_keystore_user')],
    ...['--ks-pass', `pass:${of('debug_keystore_pass')}`, file],
  );
}
// An Android trial for a phone: number.apk begins with the page that tells how far the phone comes (ui/start). The
// project's own settings are changed only while it is made. arch: arm64-v8a, or x86_64 for a pretend phone.
function phone(file, number, arch = 'arm64-v8a') {
  const root = path.resolve(__dirname, '../../../godot'),
    project = path.join(root, 'project.godot'),
    presets = path.join(root, 'export_presets.cfg'),
    was = [project, presets].map(f => fs.readFileSync(f, 'utf8')),
    put = (/** @type {string} */ s, /** @type {[RegExp, string][]} */ ...all) =>
      all.reduce((t, [from, to]) => {
        if (!from.test(t)) throw new Error(`not found: ${from}`);
        return t.replace(from, to);
      }, s);
  let r;
  try {
    fs.writeFileSync(
      project,
      put(
        was[0],
        [
          /^run\/main_scene=.*$/m,
          `run/main_scene="res://ui/start/start.tscn"\nconfig/version="${number}"`,
        ],
        [/^\[display\]$/m, '[debug]\n\nfile_logging/enable_file_logging=true\n\n[display]'],
      ),
    );
    fs.writeFileSync(
      presets,
      put(
        was[1],
        // (Only a trial has the goblin road.)
        [/^platform="Android"$/m, 'platform="Android"\ncustom_features="goblin_road"'],
        [/^version\/code=.*$/m, `version/code=${number}`],
        [/^version\/name=.*$/m, `version/name="0.${number}"`],
        [/^architectures\/arm64-v8a=.*$/m, `architectures/arm64-v8a=${arch === 'arm64-v8a'}`],
        [/^architectures\/x86_64=.*$/m, `architectures/x86_64=${arch === 'x86_64'}`],
      ),
    );
    r = spawnSync(
      godot,
      ['--headless', '--path', root, '--export-debug', 'Android', path.resolve(file)],
      {
        encoding: 'utf8',
      },
    );
  } finally {
    fs.writeFileSync(project, was[0]);
    fs.writeFileSync(presets, was[1]);
  }
  const wrong = (r.stdout + r.stderr)
    .split('\n')
    .filter(l => /ERROR/.test(l) && !/No project icon/.test(l));
  if (!wrong.length && !r.status) squeeze(path.resolve(file));
  console.log(wrong.join('\n') || `${file}: ${(fs.statSync(file).size / 1048576).toFixed(1)} MiB`);
  process.exit(wrong.length || r.status ? 1 : 0);
}
// Wording that only this game has (godot/ui/own.gd): none of it is in js/text.js too, and every line is used.
function ownWords(own = null) {
  const ui = path.resolve(__dirname, '../../../godot/ui'),
    keys = (/** @type {string} */ s) => [...s.matchAll(/^\s*['"]([\w.]+)['"]: ?/gm)].map(m => m[1]),
    game = keys(fs.readFileSync(path.resolve(__dirname, '../../../js/text.js'), 'utf8')),
    mine = own || keys(fs.readFileSync(path.join(ui, 'own.gd'), 'utf8')),
    code = fs
      .readdirSync(ui, { recursive: true, encoding: 'utf8' })
      .filter(f => f.endsWith('.gd') && f !== 'own.gd' && !f.startsWith('made'))
      .map(f => fs.readFileSync(path.join(ui, f), 'utf8'))
      .join('\n');
  return [
    ...mine.filter(k => game.includes(k)).map(k => `${k} of own.gd is in js/text.js too`),
    ...mine.filter(k => !code.includes(`"${k}"`)).map(k => `${k} of own.gd is not used`),
    ...(game.length > 1000 && mine.length ? [] : ['the wording was not found']),
  ];
}
async function main() {
  const [what, folder, ...more] = process.argv.slice(2);
  if (what === 'play') {
    // (killed: its first part ends by a kill, and its second looks at what is left.)
    if (folder === 'killed') await Promise.all(SIZES.map(size => play(size, folder, ['part=1'])));
    const more = folder === 'killed' ? ['part=2'] : [];
    const all = await Promise.all(SIZES.map(size => play(size, folder, more)));
    for (const [i, { code, said }] of all.entries())
      console.log(`${SIZES[i]}: ${code ? useful(said) : useful(said).split('\n').pop()}`);
    process.exit(all.some(a => a.code) ? 1 : 0);
  }
  if (what === 'town') return town(path.resolve(folder));
  if (what === 'phone') return phone(folder, ...more);
  prepare();
  if (what === 'web') {
    fs.mkdirSync(folder, { recursive: true });
    const r = spawnSync(
      godot,
      ['--headless', '--path', work, '--export-release', 'Web', path.resolve(folder, 'index.html')],
      { encoding: 'utf8' },
    );
    const page = path.resolve(folder, 'index.html');
    const about =
      'A trial of the Skyhold game screens drawn by Godot, for a phone held sideways: the start screen, the ' +
      'town map, champions, inventory, party, store, journal, trips and the battle controls over a practice ' +
      'floor. Nothing in it is a real game: taps lead from screen to screen, and two small arrows at the ' +
      'bottom go through all of them. Dark iron and gold look.';
    fs.writeFileSync(
      page,
      fs
        .readFileSync(page, 'utf8')
        .replace(
          /<title>[^<]*<\/title>/,
          `<title>Skyhold screens trial</title><meta name="claude:search" content="${about}">`,
        ),
    );
    console.log(useful(r.stdout + r.stderr), fs.readdirSync(folder).join(' '));
    return;
  }
  const jobs = [];
  if (what === 'shots') {
    const sizes = /^\d+x\d+/.test(more[0] || '') ? [more.shift()] : SIZES;
    for (const s of sizes) {
      const [size, ts = '1'] = s.split('@');
      jobs.push(() => show(size, ['shots', path.resolve(folder), ts, ...more]));
    }
  } else if (what === 'faults' || what === 'touches')
    jobs.push(() => show('844x390', [what, '', '1']));
  else
    for (const s of SIZES)
      for (const ts of TEXT)
        jobs.push(() => show(s, ['check', '', String(ts), ...[folder, ...more].filter(Boolean)]));
  let bad = 0;
  const run = async () => {
    for (let j; (j = jobs.shift());) {
      const { code, said } = await j();
      if (code) bad++;
      console.log(useful(said));
    }
  };
  await Promise.all([run(), run(), run()]);
  if (what === 'check')
    for (const wrong of ownWords()) {
      bad++;
      console.log(wrong);
    }
  if (what === 'faults' && ownWords(['trip.title', 'no.such']).length !== 2) bad++;
  if (what === 'check')
    console.log(
      bad ? `${bad} of ${SIZES.length * TEXT.length} have something wrong` : 'Every screen fits.',
    );
  process.exit(bad ? 1 : 0);
}
main();
