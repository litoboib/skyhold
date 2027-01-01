// Run with Node 18+. No game client or packages required.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const families=[require('../data/mage.json'),require('../data/mender.json')]
const rules=require('../data/rules.json')
const planner=require('../planner/model.js')
const seen=new Set(),id=x=>{assert(x&&!seen.has(x));seen.add(x)}
const model=planner(families),{app,read}=model
let states=0,examples=0,tests=0
function valid(){
  const {byId,available}=read()
  const skills=app.slots.filter(Boolean)
  assert.equal(skills.length,new Set(skills).size)
  assert.equal(app.slots.length,6)
  app.slots.forEach((x,i)=>{
    if(!x){assert(app.level<9);return}
    assert(available.includes(byId(x)))
    assert(byId(x).allowed_slots.includes(i+1))
  })
}
for(let fi=0;fi<families.length;fi++){
  model.change('family',fi)
  const f=families[fi]
  assert.equal(f.starter_actions.length,6)
  f.starter_actions.forEach(s=>id(s.id))
  for(let j=0;j<f.paths.length;j++){
    model.change('path',j)
    const p=f.paths[j]
    const acts=p.actions
    assert.equal(acts.length,9)
    acts.forEach(s=>id(s.id))
    assert.equal(acts[8].inherits_once,f.starter_actions[5].id)
    assert(!p.chain_preview.enabled&&p.chain_preview.window_s===2.5)
    assert(acts.some(s=>s.id===p.chain_preview.opener_id))
    assert.equal(p.masteries.length,2)
    assert.equal(p.passive_ranks.length,2)
    assert(p.auto)
    for(let level=1;level<=40;level++){
      model.change('level',level);valid();states++
      if(level>=9&&level<30)assert.equal(app.slots[5],f.starter_actions[5].id)
      if(level>=30)assert.equal(app.slots[5],acts[8].id)
      if(level>=15)assert.equal(app.slots[1],p.signature_id)
      if(level<40)assert.equal(model.choose(p.masteries[0].id),false)
      assert.equal(model.equip(0,'wrong_path'),false)
      if(!rules.valid_build_counts[level])continue
      const {candidates,combos}=read()
      const found=new Set()
      const flex=candidates(2)
      for(const attack of candidates(0)){
        for(const a of flex)for(const b of flex)for(const c of flex){
          if(new Set([a,b,c]).size!==3)continue
          model.equip(0,attack.id)
          ;[a,b,c].forEach((s,k)=>assert(model.equip(k+2,s.id)))
          valid()
          assert.deepEqual(app.slots.slice(2,5),[a.id,b.id,c.id])
          found.add([attack.id,...[a.id,b.id,c.id].sort()].join('|'));tests++
        }
      }
      assert.equal(found.size,rules.valid_build_counts[level])
      assert.equal(found.size,combos)
    }
    p.examples.forEach((e,i)=>{
      model.sample(i);valid();examples++
      assert.equal(read().needs.length,0)
      assert.equal(read().mastery.id,e.mastery_id)
      const dep=read().mastery.requires_equipped[0]
      if(!dep)return
      const slot=app.slots.indexOf(dep)
      model.equip(slot,read().candidates(slot).find(x=>!app.slots.includes(x.id)).id)
      assert.deepEqual(read().needs,[dep]);assert.equal(app.mastery,e.mastery_id)
      assert(model.equip(slot,dep));assert.deepEqual(read().needs,[])
    })
  }
}
assert.equal(seen.size,66)
assert.equal(examples,12)
assert.equal(rules.reference.chains_enabled,false)
const {icons}=require('../data/icons.json')
const {chains,rules:chainRules}=require('../data/chains.json')
const dash=require('../data/dash.json')
assert.equal(icons.length,66)
assert.equal(new Set(icons.map(r=>r.id)).size,66)
assert.equal(chains.length,12)
assert.equal(chainRules.enabled,false)
assert.equal(chainRules.auto_spend,false)
assert.equal(chainRules.window_s,2.5)
assert.deepEqual(dash.mechanical_overrides,{})
assert.equal(dash.added_skill_slots,0)
assert.equal(dash.added_icons,0)
for (const r of icons){
  const path=families.flatMap(f=>f.paths).find(p=>p.path_id===r.path_id)
  if (r.kind==='action')assert(path.actions.some(a=>a.id===r.id&&a.name===r.name&&a.level===r.level))
  else assert(chains.some(c=>c.id===r.id&&c.path_id===r.path_id&&c.opener_id===r.opener_id&&c.follow_up===r.name))
  for (const size of [256,1024]){
    const img=fs.readFileSync(__dirname+'/../'+r.files[size])
    assert.equal(img.toString('ascii',1,4),'PNG')
    assert.equal(img.readUInt32BE(16),size)
    assert.equal(img.readUInt32BE(20),size)
    assert.equal(img[25],6)
  }
}
const html=fs.readFileSync(__dirname+'/../Stonebridge-Planner.html','utf8')
const nodes={},handlers={}
for(const [,key] of html.matchAll(/ id="([^"]+)"/g))nodes[key]={dataset:{},focus(){}}
let time=0,job
const doc={body:{style:{setProperty(){}}},getElementById:id=>nodes[id],querySelector:()=>null,addEventListener:(type,fn)=>handlers[type]=fn}
const vmctx=vm.createContext({document:doc,performance:{now:()=>time},setTimeout:(fn,t)=>{assert.equal(t,2500);job=fn;return 1},clearTimeout:()=>job=null})
vm.runInContext(html.split('<script>')[1].split('</script>')[0],vmctx)
const press=(op,index,t={})=>handlers.click({target:{closest:()=>Object.assign(t,{dataset:{op,index}})}})
let taps=0
for(const [fi,f] of families.entries()){
  press('family',fi)
  for(const [i,p] of f.paths.entries()){
    press('path',i)
    press('view',0)
    for(const level of [1,3,5,7,9,10,15,18,20,22,26,30,40]){
      handlers.change({target:{id:'level',value:level}})
      assert(nodes.description.innerHTML.includes(level<15?f.name:p.name))
      assert(nodes.content.innerHTML.includes(level<15?f.starter_actions[0].name:p.actions[0].name))
    }
    for(const [k,ex] of p.examples.entries()){
      press('sample',k)
      assert.equal(vm.runInContext('app.slots.join(",")',vmctx),ex.skill_ids.join(','))
      assert(nodes.content.innerHTML.includes(ex.tactic))
    }
    press('view',1);press('master',0)
    assert(nodes.content.innerHTML.includes(p.passive))
    assert(nodes.content.innerHTML.includes(p.masteries[0].name))
    press('reset',0);press('view',2)
    const available=chains.filter(c=>c.path_id===p.path_id)
    assert.equal(available.length,fi?1:3)
    for (const ch of available){
      const ci=chains.indexOf(ch)
      const action=p.actions.find(a=>a.id===ch.opener_id)
      assert(action&&action.default)
      assert.equal(ch.window_s,2.5)
      assert.equal(ch.enabled,false)
      assert(nodes.content.innerHTML.includes(ch.follow_up))
      const t={classList:{add(){},remove(){}},nextElementSibling:{}}
      press('try',ci,t);assert(t.innerHTML.includes(ch.follow_up))
      time+=2499;press('try',ci,t)
      assert(t.nextElementSibling.innerHTML.includes(ch.effect))
      assert(t.innerHTML.includes(action.name));assert.equal(job,null)
      press('try',ci,t);time+=2500;press('try',ci,t)
      assert(t.nextElementSibling.innerHTML.includes(ch.skip))
      press('try',ci,t);time+=2500;job()
      assert(t.nextElementSibling.innerHTML.includes(ch.skip))
      press('try',ci,t);press('view',0);assert.equal(job,null);press('view',2)
      taps++
    }
  }
}
console.log('PASS • '+states+' level states, '+tests+' loadout permutations, '+examples+' sample builds, '+taps+' chain timing cases and 132 PNGs. UI logic uses a simulated document and clock.')

