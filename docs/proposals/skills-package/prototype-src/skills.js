(()=>{
 const root=document.getElementById('mb-skillstudy')
 const el=s=>root.querySelector(s), all=s=>Array.from(root.querySelectorAll(s))
 const skills=[
  ['Shielded Strike','Primary','0.9s per hit','Deal 90% attack power per hit. Every third hit slows the target by 20% for 2s.','Hold to attack','Keep a fleeing enemy in reach.'],
  ['Commanding Roar','Taunt','10s cooldown','Draw up to 6 nearby foes to you for 3s. They deal 15% less damage to allies for 4s.','Signature skill','Affects enemies within 6 m. Bosses finish scripted attacks.'],
  ['Crushing Bash','Interrupt','8s cooldown','Smash one enemy for 140% attack power. Interrupt its cast and stun it for 1.5s.','Close range','Interrupts marked casts even if the target resists the stun.'],
  ['Whirlwind Slash','Area','6s cooldown','Sweep a full circle around you. Deal 160% attack power to each enemy within 3 m.','On hit · 2.5s to follow up','Reverse Cleave  →  Blade Hurricane'],
  ['Iron Fortress','Guard','18s cooldown','Take 45% less damage for 4s. Allies within 4 m take 20% less damage.','Party defense','Face the pack to keep Stand Fast charging while you guard.'],
  ['Unbreakable','Ultimate','36s cooldown','For 6s, heal 2% of max health per second, resist knockback and take 25% less damage.','Second Wind','Restores 12% of max health over the full duration.'],
  ['Sentry Cut','Primary','1.2s per hit','Deal 110% attack power. Every third hit gives the nearest ally a 3% barrier for 4s.','Hold to attack','The barrier scales with your ally’s maximum health.'],
  ['Shield Rush','Interrupt','10s cooldown','Charge up to 5 m. Deal 110% attack power to the first enemy, interrupt its cast and stun it for 1s.','Gap closer','Reach a distant caster before the spell lands.'],
  ['Hold the Line','Area','8s cooldown','Strike a 5 m cone for 130% attack power. Slow enemies by 45% for 3s.','Crowd control','Aim down a narrow path to slow the whole group.']
 ]
 const slots=[0,1,2,3,4,5], labels=['Primary','Taunt','Flex','Flex','Flex','Ultimate']
 const names=['Bulwark','Reprisal'], chainNames=['Whirlwind Slash','Reverse Cleave','Blade Hurricane']
 const isFlex=i=>[2,3,4,7,8].includes(i)
 const primary=i=>i===0||i===6
 let tab='passive',selected=3,mastery=0,moving=false,step=0,until=0,timer,clock,result=''
 const say=message=>{el('[role=status]').textContent=message}
 const copy=(target,words)=>{
  target.replaceChildren()
  for(const part of words.split(/(\d+(?:\.\d+)?(?:%|s| m)?)/g)){
   if(/^\d/.test(part)){
    const strong=document.createElement('strong')
    strong.textContent=part
    target.append(strong)
   }else target.append(part)
  }
 }
 const btnTry=el('.mb-try'),btnEdit=el('.mb-edit'),bar=el('.mb-barstate')
 const grid=el('.mb-atlas'),row=el('.mb-row')
 const tile=(templateName)=>el(templateName).content.firstElementChild.cloneNode(true)
 const cells=skills.map((s,i)=>{
  const button=tile('#mb-cell-template')
  button.querySelector('.mb-art').dataset.art=i
  button.querySelector('.mb-cellname').textContent=s[0]
  button.addEventListener('click',()=>inspect(i))
  return button
 })
 for(const index of [0,6,1,2,7,3,4,8,5])grid.append(cells[index])
 const buttons=labels.map((name,k)=>{
  const button=tile('#mb-slot-template')
  button.querySelector('.mb-num').textContent=k+1
  button.querySelector('.mb-slotname').textContent=name
  button.addEventListener('click',()=>chooseSlot(k))
  row.append(button)
  return button
 })
 const guard=()=>slots.includes(4)
 const silence=()=>{clearTimeout(timer);if(clock)clock.cancel();step=0;until=0;result=''}
 const eligible=k=>primary(selected)?k===0:k>=2&&k<=4&&slots[k]!==selected&&isFlex(selected)
 function inspect(i){
  silence()
  selected=i;tab='active';moving=false
  draw()
  say(skills[i][0]+' · '+skills[i][3])
 }
 function chooseSlot(k){
  if(step&&slots[k]===3){advance();return}
  if(!moving){inspect(slots[k]);return}
  if(!eligible(k))return
  const prev=slots.indexOf(selected),out=slots[k]
  if(prev!==-1)slots[prev]=out
  slots[k]=selected
  moving=false
  draw()
  say(skills[selected][0]+' equipped in slot '+(k+1)+'. '+bar.textContent)
 }
 function advance(){
  if(step&&performance.now()>=until){finish(false);return}
  if(step===2){finish(true);return}
  silenceClock()
  step++
  result=''
  until=performance.now()+2500
  draw()
  const track=el('.mb-window')
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&track.animate){
   clock=track.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:2500,fill:'forwards'})
  }
  timer=setTimeout(()=>finish(false),2500)
  say(chainNames[step]+' ready for 2.5 seconds.')
 }
 function silenceClock(){clearTimeout(timer);if(clock)clock.cancel()}
 function finish(won){
  silence()
  result=won?'Chain complete':'Window closed'
  draw();say(result)
 }
 all('[data-mastery]').forEach((button,index)=>button.addEventListener('click',()=>{
  mastery=index;draw();say(names[index]+(index===0&&!guard()?' requires Iron Fortress.':' selected.'))
 }))
 all('[data-tab]').forEach(button=>button.addEventListener('click',()=>{
  if(button.dataset.tab===tab)return
  silence();tab=button.dataset.tab;moving=false;draw()
  say(tab==='active'?'Active skills. '+skills[selected][0]:'Passives. Stand Fast and '+names[mastery])
 }))
 el('.mb-reequip').addEventListener('click',()=>{
  silence();selected=4;tab='active';moving=true;draw();buttons[2].focus()
  say('Choose a flex slot for Iron Fortress.')
 })
 btnEdit.addEventListener('click',()=>{
  silence()
  moving=!moving
  draw()
  say(moving?'Choose a highlighted slot for '+skills[selected][0]:'Canceled.')
 })
 btnTry.addEventListener('click',advance)
 root.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&(moving||step)){
   silence();moving=false;draw();say('Canceled.')
  }
 })
 function drawDetail(){
  const s=skills[selected],present=slots.includes(selected),fixed=selected===1||selected===5
  const demo=selected===3&&!moving,slot=slots.indexOf(selected)+1
  const masteryOn=mastery===0&&selected===4,reprisal=mastery===1&&primary(selected)
  let desc=s[3],title=s[4],body=s[5]
  if(masteryOn){
   desc='Take 45% less damage for 4s. Allies within 7 m take 25% less damage.'
   title=present?'Bulwark · Active':'Bulwark · On equip'
   body='Gains 3 m of reach and raises ally protection from 20% to 25%.'
  }else if(reprisal){
   title=present?'Reprisal · Active':'Reprisal · On equip'
   body='After Stand Fast, your next primary hit within 4s deals an extra 120% attack power.'
  }
  if(moving){
   title=primary(selected)?'Primary · Slot 1':'Choose a highlighted slot'
   body=primary(selected)?'Replace '+skills[slots[0]][0]+'.':present?'Swap places with another equipped skill.':'Replace one of your three flexible skills.'
  }else if(demo&&step){
   title='Chain · '+(step+1)+' of 3'
   body=chainNames[step-1]+'  →  '+chainNames[step]
  }else if(demo&&result){
   title=result
  }
  el('#mb-skillname').textContent=s[0]
  el('.mb-role').textContent=s[1]
  el('.mb-duration').textContent=s[2]
  copy(el('#mb-skillcopy'),desc)
  el('.mb-infolabel').textContent=title
  el('.mb-statusline').textContent=body
  btnTry.hidden=!demo
  el('.mb-trytext').textContent=step?chainNames[step]:'Try chain'
  el('.mb-window').hidden=!step
  btnEdit.hidden=!!step||fixed||(primary(selected)&&present)
  btnEdit.textContent=moving?'Cancel':present?'Move':'Equip'
  const note=el('.mb-actionnote')
  note.hidden=demo
  note.textContent=moving?'Placing '+s[0]:fixed?'Fixed in slot '+slot:present?'Equipped · Slot '+slot:primary(selected)?'Primary · Slot 1':'Flex · Slots 3–5'
 }
 function draw(){
  const pass=tab==='passive'
  el('#mb-passives').hidden=!pass;el('#mb-actives').hidden=pass
  all('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)))
  all('[data-mastery]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mastery)))
  el('.mb-req').hidden=guard()
  el('.mb-req').textContent=mastery===0?'Inactive · Needs Iron Fortress':'Requires Iron Fortress'
  el('.mb-reequip').hidden=mastery!==0||guard()
  cells.forEach((cell,i)=>{
   const at=slots.indexOf(i),num=cell.querySelector('.mb-num')
   num.hidden=at<0;num.textContent=at+1
   cell.setAttribute('aria-pressed',String(i===selected))
   cell.setAttribute('aria-label',skills[i][0]+(at>=0?', slot '+(at+1):', unequipped'))
   cell.disabled=moving||!!step
  })
  if(!pass)drawDetail()
  let state=names[mastery]+' active',caution=false
  if(mastery===0&&!guard()){state='Bulwark inactive';caution=true}
  else if(!guard()){state='No guard';caution=true}
  else if(!slots.includes(2)&&!slots.includes(7)){state='No interrupt';caution=true}
  if(moving){state=primary(selected)?'Tap slot 1':'Tap a lit slot';caution=false}
  if(step){state=slots.includes(3)?'Tap slot '+(slots.indexOf(3)+1):'Chain preview';caution=false}
  bar.textContent=state;bar.classList.toggle('mb-caution',caution)
  el('.mb-bartitle').textContent=moving?'Select slot':step?'Follow-up':'Combat bar'
  buttons.forEach((b,k)=>{
   const skill=slots[k],linked=mastery===0?skill===4:k===0,emphasis=pass?linked? 'mastery':'':skill===selected?'selected':''
   const next=step&&skill===3
   b.dataset.highlight=moving?(eligible(k)?'target':''):next?'target':emphasis
   b.disabled=moving?!eligible(k):!!step&&!next
   b.querySelector('.mb-art').dataset.art=next?8+step:skill
   b.querySelector('.mb-slotname').textContent=next?'Tap again':labels[k]
   b.setAttribute('aria-label','Slot '+(k+1)+', '+labels[k]+', '+(next?chainNames[step]:skills[skill][0])+(linked?', enhanced by '+names[mastery]:''))
  })
 }
 draw()
})()
