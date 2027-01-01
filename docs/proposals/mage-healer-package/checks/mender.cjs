// Normal mode design calculations. Run with node checks/mender.cjs.
const assert = require('node:assert/strict')
const f = require('../data/mender.json')
const rules = require('../data/rules.json')
const doc = f.paths.find(p=>p.path_id === 'red_doctor')
assert.equal(doc.roster_status, 'confirmed')
assert.equal(doc.character, 'Lucan Vey')
assert.deepEqual(f.paths.map(x=>x.name), ['Briarsage','Sun Cantor','Red Doctor'])
const ap = rules.reference.attack_power
assert.equal(ap,100)
const [needle,fan,mark,heart,burst,dose,interrupt,cut,ult] = doc.actions
const [redline,vial] = doc.masteries
const direct = (actualHpLosses,rate=doc.passive_ranks[1]) =>
  Math.min(ap*doc.passive_cast_cap_ap, rate*actualHpLosses.reduce((a,b)=>a+b,0))
assert.equal(direct([needle.damage_ap*ap], doc.passive_ranks[0]),20)
assert.equal(direct([needle.damage_ap*ap]),24)
assert.equal(direct([mark.damage_ap*ap]),36)
assert.equal(direct([0]),0)
assert.equal(direct([10]),3)
assert.equal(direct([burst.damage_ap*ap]),27)
assert.equal(direct(Array(burst.max_targets).fill(burst.damage_ap*ap)),60)
assert.equal(direct(Array(fan.max_targets).fill(fan.damage_ap*ap)),54)
const heartHeal=hp=>direct([heart.damage_ap*ap],doc.passive_ranks[1]*(hp<heart.threshold_hp?heart.conversion_multiplier:1))
assert.equal(heartHeal(0.39),60)
assert.equal(heartHeal(0.4),45)
function newMark(mastery){
  const paid=new Set()
  return function bonus(actor,elapsed,hpLoss,primary=true){
    if(elapsed<0||elapsed>=mark.mark_s||hpLoss<=0||!primary)return 0
    const token=actor+'/'+Math.floor(elapsed/mark.per_hero_interval_s)
    if(paid.has(token))return 0
    paid.add(token)
    return Math.min(ap*(mastery?.mark_cap_ap_per_hero??mark.mark_cap_ap_per_hero),hpLoss*mark.mark_heal_fraction)
  }
}
const bonus=newMark()
assert.equal(bonus('Lucan',0,120,false),0)
assert.equal(bonus('Vanguard',0,0),0)
const volley=direct([80])+bonus('Lucan',0.05,80)+bonus('Vanguard',0.1,120)+bonus('Marksman',0.2,200)
assert.equal(400+volley,459)
assert.equal(bonus('Marksman',0.8,200),0)
assert.equal(bonus('Marksman',1,200),15)
assert.equal(bonus('Marksman',6,200),0)
assert.equal(newMark(redline)('Marksman',0,200),20)
assert.equal(dose.heal_ap*ap,100)
assert.equal(dose.heal_ap*ap+vial.extra_heal_ap*ap,140)
assert.equal(doc.chain_preview.enabled,false)
assert.equal(doc.chain_preview.heal_ap*ap,75)
assert.equal(ult.inherits_once,f.starter_actions[5].id)
assert.equal(ult.replaces_passive_on_hit,true)
const pulse=losses=>Math.min(ap*ult.pulse_cap_ap,Math.max(0,...losses)*ult.pulse_heal_fraction)
assert.equal(pulse([]),0)
assert.equal(pulse([10,20,30]),9)
assert.equal(pulse([100]),12)
assert.equal(pulse([40,40,40,40,40,40]),12)
assert.equal(ult.pulses*pulse([ap*ult.damage_ap])+3*.5*ap,210)
console.log('PASS • Three Mender paths. Verified Red Doctor healing, mark limits, Heartseeker, masteries, chains and Glass Heart.')
