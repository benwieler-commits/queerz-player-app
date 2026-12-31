import {element,button} from './upgrades.js';
import {slayBudget,slayPlan,upgrades,triggered,driveText} from './shared/move-rewards.js';
import {cleanName} from './shared/progression.js';

// Keep unconfirmed picks with the current roll only. Never transmit a draft.
const drafts=new WeakMap();
export function openSlay(roll,done){
 if(!slayBudget(roll)||roll.resolution||document.querySelector('#slayUpgradesModal'))return;
 const dialog=element('dialog',null,'grow-dialog slay-picker');
 dialog.id='slayUpgradesModal';dialog.setAttribute('aria-label','Slay upgrades');
 const pane=element('div',null,'grow-pane'), max=slayBudget(roll);
 const {picks,free,allowRepeat}=drafts.get(roll)??{picks:[],free:[],allowRepeat:false};
 const list=element('div',null,'pick-list'),footer=element('footer'),note=element('p',null,'pick-preview');
 const count=element('strong'),house=element('input');house.type='checkbox';house.checked=allowRepeat;
 const confirm=button('Confirm upgrades',()=>{
  const plan=slayPlan(roll,picks,house.checked,free);
  if(!plan?.complete||roll.resolution)return;
  drafts.delete(roll);dialog.close();done(plan.summary);
 },'grow-button gold');
 const controls=[];
 function draw(){
  drafts.set(roll,{picks,free,allowRepeat:house.checked});
  const plan=slayPlan(roll,picks,house.checked,free);
  count.textContent=picks.length+' of '+max+' selected';
  note.textContent=plan.summary;
  confirm.disabled=!plan.complete;
  for(const {k,less,more,qty} of controls){
   const n=picks.filter(v=>v===k).length;
   qty.textContent=n;less.disabled=n===0;
   more.disabled=plan.complete||(!plan.repeat&&n>0);
  }
 }
 pane.append(element('small',max===3?'OVERDRIVE  ·  12+':max===2?'FULL HIT  ·  10+':'PARTIAL HIT  ·  7–9'),
  element('h2','Slay · Choose '+max+(max===1?' upgrade':' upgrades')),
  element('p',max===3?'You can choose the same upgrade up to three times.':max===2?'Choose two different upgrades. Repeats normally require Overdrive and 12+.':'Choose one effect. You can change it before confirming.'));
 if(max===2){
  const label=element('label',null,'weak-option');
  label.append(house,document.createTextNode('House rule · MC allows the same upgrade twice'));
  house.onchange=()=>{if(!house.checked&&picks.length===2&&picks[0]===picks[1])picks.pop();draw();};
  pane.append(label);
 }
 for(const [k,name,desc] of upgrades){
  const row=element('div',null,'pick-row'),text=element('div'),qty=element('output');
  const less=button('−',()=>{const n=picks.lastIndexOf(k);if(n>=0)picks.splice(n,1);draw();});
  const more=button('+',()=>{if(slayPlan(roll,[...picks,k],house.checked,free))picks.push(k);draw();});
  less.setAttribute('aria-label','Remove '+name);more.setAttribute('aria-label','Add '+name);
  qty.setAttribute('aria-label',name+' count');
  text.append(element('strong',name),element('small',desc));row.append(text,less,qty,more);
  controls.push({k,less,more,qty});list.append(row);
  if(roll.slayFree?.includes(k)){
   const label=element('label',null,'weak-option'),box=element('input');box.type='checkbox';box.checked=free.includes(k);
   box.onchange=()=>{if(box.checked)free.push(k);else free.splice(free.indexOf(k),1);draw();};
   label.append(box,document.createTextNode('Also take '+name+' free from your theme'));list.append(label);
  }
 }
 const bottom=element('div',null,'pick-summary');bottom.setAttribute('aria-live','polite');
 const clear=button('Reset',()=>{picks.length=free.length=0;list.querySelectorAll('input').forEach(b=>b.checked=false);draw();});
 footer.append(button('Later',()=>dialog.close()),clear,confirm);
 bottom.append(count,note,footer);pane.append(list,bottom);dialog.append(pane);
 dialog.onclose=()=>dialog.remove();document.body.append(dialog);draw();dialog.showModal();
}

export function showReward(card,roll,finish){
 card.replaceChildren();card.hidden=true;
 if(!roll)return;
 const drive=driveText(roll),slay=slayBudget(roll);
 if(!drive&&!slay&&!roll.resolution)return;
 card.hidden=false;
 if(drive)card.append(element('p',drive));
 if(roll.resolution){card.append(element('strong',roll.resolution));return;}
 const done=(text,effects=[])=>finish(roll,text,effects);
 if(slay){
  card.append(button('Choose Slay upgrades ('+slay+')',()=>openSlay(roll,done),'grow-button gold'));
  return;
 }
 if(!triggered(roll))return;
 const fields=element('div',null,'reward-fields'),options=element('div',null,'reward-options');
 card.append(options,fields);
 function named(title,tier=0,n=1){
  fields.replaceChildren();
  const inputs=[];
  for(let j=0;j<n;j++){
   const input=element('input'),label=element('label',title+(n>1?' '+(j+1):''));
   input.maxLength=64;input.placeholder=tier?'Name the status':'Name the story tag';label.append(input);fields.append(label);inputs.push(input);
  }
  const error=element('p');error.setAttribute('role','alert');
  fields.append(error,button('Add to sheet',()=>{
   const names=inputs.map(i=>cleanName(i.value));
   if(names.some(v=>!v)||new Set(names).size!==names.length){error.textContent='Use a distinct name for each effect.';return;}
   const effects=names.map(name=>({name,...(tier?{tier,positive:true}:{}),modifier:tier||1,
     clicked:false,playerCreated:true,isOngoing:true,isTemporary:false}));
   done(title+' · '+names.join(' + ')+(tier?' · tier '+tier:''),effects);
  },'grow-button gold'));
  inputs[0].focus();
 }
 if(roll.move==='care'){
  options.append(button('Power + 2 · Clear effects',()=>done('care-focus')),
   button('Large group or area',()=>done('Care · Apply Power '+roll.power+' across a large group or area with the MC.')));
 }else if(roll.move==='be-vulnerable'){
  options.append(button('Positive status · 2',()=>named('Positive status',2)),button('Two story tags',()=>named('Story tag',0,2)));
 } else if(roll.move==='resist'){
  options.append(button('Reflect',()=>done('Reflect · MC applies the original tier'+(roll.incomingTier?' ('+roll.incomingTier+')':'')+' to the attacker.')),
   button('Ongoing defense · 1',()=>named('Ongoing defense',1)));
 } else if(roll.move==='talk-it-out'){
  options.append(button('Record relationship · 2',()=>named('Relationship',2)));
  fields.append(element('small','Record your side here. The MC handles the other character.'));
 }
}
