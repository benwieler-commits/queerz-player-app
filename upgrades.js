import {rewards} from './shared/move-rewards.js';
import {books,bookFor,families,moves,perks,upgrade} from './shared/progression.js';
export function element(tag,text,cls) {
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(cls)el.className=cls;
 return el;
}
export function button(text,click,cls='grow-button') {
 const btn=element('button',text,cls);
 btn.type='button';btn.onclick=click;
 return btn;
}
export function renderProgress(parent,s,i,open) {
 const t=s.themes[i];
 parent.replaceChildren();
 const line=element('div',null,'progress-line');
 line.append(element('strong','Growth '+t.growth+'/3'));
 if(t.upgrades)line.append(button('Choose upgrade ('+t.upgrades+')',open,'grow-button gold'));
 else if(s.momentsReady&&i===0) line.append(element('span','Choose a Moment above'));
 parent.append(line);
 if(t.lastUpgrade)parent.append(element('small',t.lastUpgrade));

 if(perks(t).length){
  const list=element('details');list.open=parent.dataset.open==='yes';
  list.ontoggle=()=>{if(list.isConnected)parent.dataset.open=list.open?'yes':'no';};
  list.append(element('summary','Improvements ('+perks(t).length+')'));
  for(const p of t.perks){
   list.append(element('strong',[p.name,p.detail,moves[p.move]].filter(Boolean).join(' · ')),element('p',p.effect+(p.move&&Object.hasOwn(rewards,p.move)?' On 12+ · '+rewards[p.move]:'')));
  }
  parent.append(list);
 }
}
export function openUpgrade(sheet,i,changed) {
 if(document.querySelector('dialog.grow-dialog[open]'))return;
 const t=sheet.themes[i], id=sheet.characterId;
 if(!t.upgrades)return;
 const dialog=element('dialog',null,'grow-dialog');
 dialog.setAttribute('aria-label','Theme upgrade');
 const form=element('form'),menu=element('div',null,'grow-menu'),fields=element('section');
 const error=element('p',null,'grow-error');error.setAttribute('role','alert');
 const actions=element('footer'),submit=element('button','Apply upgrade','grow-button gold');
 submit.type='submit';submit.disabled=true;
 actions.append(button('Decide later',()=>dialog.close()),submit);
 const track=t.type==='rainbow'?'Shade':'Release';
 const choice={};
 const heading=element('h2',t.name||'Theme '+(i+1));
 form.append(element('small','THEME UPGRADE  ·  '+t.upgrades+' READY'),heading,
  element('p','Choose one change. You can come back from this theme whenever you’re ready.'),menu,fields,error,actions);
 dialog.append(form);
 function input(where,label,key) {
  const row=element('label',label),control=element('input');control.maxLength=100;
  choice[key]='';control.oninput=()=>choice[key]=control.value;
  row.append(control);where.append(row);
 }
 function select(where,label,entries,key,draw) {
  const row=element('label',label),control=element('select');
  for(const [value,name] of entries)control.add(new Option(name,value));
  control.onchange=()=>{choice[key]=control.value;draw?.(control.value);};
  row.append(control);where.append(row);control.onchange();
 }
 function bonus(where,info){
  if(info==='move'){
   const hint=element('p',null,'drive-preview');
   select(where,'Core move',Object.entries(moves),'move',v=>hint.textContent='12+ · '+rewards[v]);
   where.append(hint);
  }
  else if(info==='Gear'){
   const gear=element('div');
   select(where,'Q-Gear ability',books['Q-Gear'].map(([n])=>[n,n]),'gear',name=>{
    const [,description,extra]=books['Q-Gear'].find(row=>row[0]===name);
    gear.replaceChildren(element('p',description));bonus(gear,extra);
   });
   where.append(gear);
  }else if(info)input(where,info,'text');
 }
 function improvements(){
  const fixed=bookFor(t),pane=element('div');
  const display=book=>{
   pane.replaceChildren();
   if(book==='Custom'){
    input(pane,'Improvement name','text');input(pane,'What does it do?','effect');return;
   }
   const available=books[book].filter(([n])=>!perks(t).some(p=>p.name===n));
   if(!available.length){pane.append(element('p','You have all five improvements here.'));choice.name='';return;}
   const hint=element('div');
   select(pane,book+' improvement',available.map(([n])=>[n,n]),'name',name=>{
    const [,effect,info]=available.find(row=>row[0]===name);
    hint.replaceChildren(element('p',effect));bonus(hint,info);
   });
   pane.append(hint);
  };
  if(fixed)display(fixed);
  else select(fields,'Themebook',[...families[t.type],'Custom'].map(b=>[b,b]),'book',display);
  fields.append(pane);
 }
 function weakness(){
  const entries=[t.weaknessTag,...(t.moreWeaknesses||[])].map((n,j)=>[j,n]).filter(row=>row[1]);
  const sub=element('div');
  select(fields,'Change',[['add','Add a weakness'],...(entries.length?[['rewrite','Rewrite a weakness'],['remove','Remove a weakness']]:[])],'action',action=>{
   sub.replaceChildren();
   if(action!=='add')select(sub,'Existing weakness',entries,'target',v=>choice.slot=Number(v));
   if(action!=='remove')input(sub,'New weakness','text');
   else sub.append(element('p','Removing this weakness also removes a way to earn Growth.'));
  });
  fields.append(sub);
 }
 const options=[
  ['power','New power tag',()=>{fields.append(element('p','What else can this theme help you do? Use an unanswered question from its themebook.'));input(fields,'New power tag','text');}],
  ['weakness','Change weaknesses',weakness],
  ['perk','Theme improvement',improvements],
  ['reset','Clear '+track,()=>{const n=t[track.toLowerCase()];fields.append(element('p',n?'Clear all '+n+' marks on this theme.':'No marks to clear. Choose a different upgrade.'));submit.disabled=!n;}],
  ['evolution','Mark Evolution',()=>fields.append(element('p','Gain one Evolution point for your hero. At five, work with your MC on a major change. Current marks · '+(sheet.evolution||0)+'/5.'))]
 ];
 for(const [kind,title,draw] of options){
  const btn=button(title,()=>{
   for(const other of menu.children)other.setAttribute('aria-pressed',String(btn===other));
   for(const k in choice)delete choice[k];
   choice.kind=kind;error.textContent='';fields.replaceChildren();submit.disabled=false;draw();
  });
  btn.setAttribute('aria-pressed','false');menu.append(btn);
 }
 form.onsubmit=e=>{
  e.preventDefault();if(submit.disabled)return;
  if(sheet.characterId!==id||sheet.themes[i]!==t){dialog.close();return;}
  let note;
  try{note=upgrade(sheet,i,choice);}catch(err){error.textContent=err.message;return;}
  const fields=choice.kind==='power'||(choice.kind==='perk'&&choice.name==='The Moment That Shaped Me')?
    ['powerTags','unlockedTags','burntPowerTags']:choice.kind==='reset'?[track.toLowerCase(),'markNotes']:
    choice.kind==='weakness'?['weaknessTag','moreWeaknesses']:[];
  submit.disabled=true;dialog.close();changed(i,note,fields);
 };
 dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
}
