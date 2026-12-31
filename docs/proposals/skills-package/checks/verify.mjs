// Run from any directory with Node 18+.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRules} from '../reference/loadout.mjs'
const read = path => readFileSync(new URL('../'+path, import.meta.url))
const load = path => JSON.parse(read(path))
const data = load('data/guardian.json')
const art = load('data/art.json')
const cases = load('checks/cases.json')
const chain = load('reference/chain-preview.json')
const {inspect, defaults, equip, builds} = createRules(data)

assert.equal(data.guardian_actions.length, 6)
assert.equal(data.paths.length, 3)
const all = [...data.guardian_actions, ...data.paths.flatMap(p => p.actions)]
const ids = new Set(all.map(a => a.id))
assert.equal(ids.size, 33)
for (const id of ids) assert.match(id,/^[a-z0-9_]+$/)
for (const [old, current] of Object.entries(data.legacy_skill_ids)) {
  assert(ids.has(current))
  const test = defaults(40, 'gravewarden')
  const pos = test.skill_ids.indexOf(current)
  test.skill_ids[pos < 0 ? 2 : pos] = old
  const normalized = inspect(test)
  assert(normalized.valid && normalized.skill_ids.includes(current))
}
assert.equal(chain.enabled_in_combat,false)
assert(ids.has(chain.opening_skill_id))
for (const {name, state, expect} of cases) {
  const actual = inspect(state)
  for (const key of Object.keys(expect)) assert.deepEqual(actual[key], expect[key], name+' / '+key)
}
for (let level = 1; level < 15; level++) assert(inspect(defaults(level)).valid)
const levels = [15,18,22,26,30,40]
const expected = [1,2,8,20,20,20]
let count = 0
for (const path of data.paths) {
  const pid = path.path_id
  assert.equal(path.actions.length,9)
  assert.equal(path.masteries.length,2)
  assert.equal(path.actions.filter(a => a.bank === 'flex').length,5)
  assert.equal(path.actions.filter(a => a.bank === 'primary').length,2)
  assert(path.actions.some(a => a.bank==='signature' && a.id===path.signature_id))
  assert(inspect({...defaults(path.example.level,pid),skill_ids:path.example.equipped}).valid)
  for (const m of path.masteries) {
    for (const id of m.requires_equipped) assert(path.actions.some(a => a.id===id))
    assert(inspect({...defaults(40,pid),mastery_id:m.id}).mastery_active)
  }
  for (let level = 15; level <= 40; level++) {
    const stock = inspect(defaults(level,pid))
    assert(stock.valid && stock.passive_rank === (level>=20 ? 2 : 1))
    assert.equal(stock.skill_ids[5]==='guardian_second_wind',level<30)
  }
  for (const [j,level] of levels.entries()) {
    const list = Array.from(builds(level,pid))
    assert.equal(list.length,expected[j])
    assert.equal(data.loadout.loadouts_per_path_by_level[level],expected[j])
    assert.equal(new Set(list.map(s=>s.skill_ids.slice().sort().join(','))).size,list.length)
    for (const state of list) {
      const flex = state.skill_ids.slice(2,5)
      for (const permutation of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]) {
        const ids = [...state.skill_ids]
        ids.splice(2,3,...permutation.map(i=>flex[i]))
        assert(inspect({...state,skill_ids:ids}).valid)
        count++
      }
    }
  }
}
const base = {...defaults(40,'vanguard'),mastery_id:'vanguard_bulwark'}
const timers = {vanguard_crushing_bash:5, vanguard_shield_rush:2}
const moved = equip(base, 'vanguard_crushing_bash',4,timers)
assert.deepEqual(moved.cooldowns,timers)
assert.equal(moved.state.skill_ids[2],'vanguard_whirlwind_slash')
assert.equal(moved.state.skill_ids[3],'vanguard_crushing_bash')
assert.equal(base.skill_ids[2],'vanguard_crushing_bash')
assert.equal(equip(base,'vanguard_shield_rush',3,timers).cooldowns.vanguard_shield_rush,5)
assert.equal(equip(base,'vanguard_shield_rush',3,{...timers,vanguard_shield_rush:7}).cooldowns.vanguard_shield_rush,7)
const off = equip(base,'vanguard_shield_rush',5)
assert.deepEqual(off.warnings,['no_guard','inactive_mastery'])
assert.equal(off.state.mastery_id,base.mastery_id)
assert(equip(off.state,'vanguard_iron_fortress',3).mastery_active)
assert.equal(equip(base,'vanguard_shield_rush',2).valid,false)
assert.equal(equip(base,'vanguard_iron_fortress',6).valid,false)
assert.equal(equip(base,'revenant_quick_draw',1).valid,false)
assert.equal(equip(base,'vanguard_sentry_cut',1).state.skill_ids[0],'vanguard_sentry_cut')
assert.equal(equip(defaults(9),'guardian_taunt',1).valid,false)
for (const action of all) {
  const starterId=art.specialization_placeholders[action.id] ?? action.id
  const resource=art.icons[starterId]
  assert(resource, 'Missing reference for '+action.id)
  for (const size of art.sizes_px) {
    const buf=read(resource.replace('{size}',size))
    assert.equal(buf.toString('ascii',1,4),'PNG')
    assert.equal(buf.readUInt32BE(16),size)
    assert.equal(buf.readUInt32BE(20),size)
    assert.equal(buf[25],6)
  }
}
const preview=read('prototype/Vanguard.html').toString()
assert.equal(preview.includes(read('prototype/src/skills.js').toString()),true)
assert(!/<(?:script|img)[^>]+src\s*=|(?:https?:)?\/\/[^\s)]+\.js/i.test(preview.replace(/;base64,[^)]*/g,'')))
console.log('PASS · '+cases.length+' cases · '+count+' slot arrangements · 3 paths · 33 skills · 36 icon exports')
console.log('PASS · unlocks, mastery dependencies, ID aliases, replacements, cooldowns and preview script parity')
