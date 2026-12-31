import {button,element as el} from './upgrades.js';
import {families,moves} from './shared/progression.js';
import {track,opposite,family,boundary,points,extras,remaining,rewards,permanent,mark,replaceTheme,claim} from './shared/evolution.js';

const title=t=>t.type==='rainbow'?'Shade':'Release';
const heading=(t,i)=>t.name||'Theme '+(i+1);
function panel(kicker,title,action=''){
 const d=el('dialog',null,'grow-dialog journey-dialog'),form=el('form');
 d.setAttribute('aria-label',title);
 const body=el('div',null,'journey-body'),error=el('p',null,'grow-error'),foot=el('footer');
 const close=()=>{d.close();d.remove();};
 const submit=el('button',action,'grow-button gold');
 submit.type='submit';
 error.setAttribute('role','alert');
 foot.append(button(action?'Cancel':'Close',close));
 if(action)foot.append(submit);
 form.append(el('small',kicker),el('h2',title),body,error,foot);
 d.append(form);d.onclose=()=>d.remove();document.body.append(d);
 return {body,foot,close,submit,show(fn){
  form.onsubmit=e=>{
   e.preventDefault();
   if(!fn||submit.disabled)return;
   try{fn();close();}catch(err){error.textContent=err.message;}
  };
  d.showModal();
 }};
}
function field(parent,label,placeholder='',required=true){
 const wrap=el('label',label),input=el('input');
 input.placeholder=placeholder;input.required=required;input.maxLength=100;
 wrap.append(input);parent.append(wrap);return input;
}
function menu(parent,label,entries){
 const wrap=el('label',label),select=el('select');
 for(const [id,name] of entries)select.add(new Option(name,id));
 wrap.append(select);parent.append(wrap);return select;
}
function themeFields(body,type,s,n){
 const name=field(body,'Theme name','Give it your own title');
 const book=field(body,'Themebook or custom category','Choose or type your own',false);
 const list=el('datalist');list.id='books-'+document.querySelectorAll('datalist').length;
 for(const item of families[type])list.append(new Option(item,item));
 book.setAttribute('list',list.id);body.append(list);
 const quote=field(body,type==='anchor'?'Anchor · What keeps you grounded?':'Runway · What do you stand for?');
 if(type==='rainbow')quote.value=s.themes[s.signatureThemeIndex]?.quote||'';
 const tags=Array.from({length:n},(_,i)=>field(body,n===1?'Power tag':'Power tag '+(i+1),'What can you do?'));
 const weakness=field(body,'Weakness tag','What gets in the way?');
 return ()=>({name:name.value,category:book.value,quote:quote.value,powers:tags.map(t=>t.value),weaknessTag:weakness.value});
}
function review(s,i,commit){
 const t=s.themes[i],state=boundary(s,i),next=opposite(t),returning=t.crossing;
 const value=points(t),[powers,weak,perks]=extras(t);
 const ui=panel(heading(t,i),returning?'Return to play':state?(state==='Icon'?'Become an Icon':'Become Basic'):'New '+family(next)+' theme',
  returning?'Confirm return':state?'Confirm change':'Replace theme');
 const {body}=ui;
 if(!returning){
  body.append(el('p',title(t)+' 3/3 · +'+value+' Evolution','journey-total'),
   el('p','1 for the theme · '+powers+' extra power · '+weak+' extra weakness · '+perks+' improvements'));
  if((s.evolution||0)+value>=5)body.append(el('strong','You’ll earn a Moment of Evolution.'));
  body.append(el('p','Your old theme, its upgrades and related combos go into History. Only the new tags will be playable.'));
  if(i===s.signatureThemeIndex&&!state)body.append(el('p','Your next available Rainbow theme takes the Signature slot. You can change it after unlocking.'));
 }
 let read;
 if(state){
  body.append(el('p',state==='Icon'?'Your last Realness theme falls away. Play out your connection to the Rainbow Empathy with your MC.':'Your last Rainbow theme falls away. Play out losing touch with the Rainbow with your MC.'),
   el('p','This slot will stay empty. Decide together whether you return, rebuild or retire. You keep this sheet and your Evolution.'));
 }else{
  body.append(el('p',returning?'After agreeing with the MC, restore this slot with a full '+family(t.type)+' theme. No extra Evolution is awarded.':'Start with one power and one weakness. This emerging theme grows through play.'));
  read=themeFields(body,returning?t.type:next,s,returning?3:1);
 }
 const reason=field(body,'What changed? · Private','Optional story note',false);
 reason.maxLength=240;reason.value=t.markNotes?.[2]||'';
 ui.foot.firstElementChild.textContent='Decide later';
 ui.show(()=>commit(replaceTheme(s,i,{...read?.(),reason:reason.value}),[i]));
}
export function markDialog(s,i,undo,commit){
 const t=s.themes[i],n=t[track(t)],key=title(t);
 if(t.crossing)return;
 if(!undo&&n===3)return review(s,i,commit);
 const ui=panel(heading(t,i)+' · '+n+'/3',undo?'Undo last '+key:'Mark '+key,undo?'Remove one mark':'Mark '+key+' '+(n+1)+'/3');
 ui.body.append(el('p',undo?'Remove the most recent mark and its note.':t.type==='rainbow'?
  'Did your choice go against your Runway? Agree with your MC before marking Shade.':
  'Did you turn away from your Anchor? Agree with your MC before marking Release.'));
 if(t.quote)ui.body.append(el('blockquote',t.quote));
 if(!undo&&n===2)ui.body.append(el('strong','You’ll review the change before the old theme leaves your sheet.'));
 const note=undo?null:field(ui.body,'What happened? · Private','Optional story note',false);
 if(note)note.maxLength=240;
 ui.show(()=>{
  mark(t,note?.value,undo);commit(key+' · '+t[track(t)]+'/3',[i],true);
  if(t[track(t)]===3)queueMicrotask(()=>review(s,i,commit));
 });
}
export function renderTrack(parent,s,i,commit){
 const t=s.themes[i],n=t[track(t)];
 const row=el('div',null,'journey-line');
 if(t.crossing){
  row.append(el('strong',t.crossing==='Icon'?'Iconhood':'Basichood'),el('p','This theme has left play. Resolve your next chapter with the MC.'),button('Plan return',()=>review(s,i,commit)));
 }else{
  if(t.emerging&&t.powerTags.filter(p=>p.trim()).length<3)row.append(el('strong','Emerging theme'));
  if(n===3)row.append(button('Review change',()=>review(s,i,commit),'grow-button gold'));
  else row.append(button('Mark '+title(t)+' · '+n+'/3',()=>markDialog(s,i,false,commit)));
  if(n)row.append(button('Undo mark',()=>markDialog(s,i,true,commit)));
 }
 parent.append(row);
}
function history(s){
 const ui=panel('Private to this sheet','Character history');
 for(const entry of [...s.journey||[]].reverse()){
  const box=el('details'),t=entry.theme;
  box.append(el('summary',entry.title),el('small',new Date(entry.at).toLocaleDateString()+(entry.earned?' · +'+entry.earned+' Evolution':'')));
  if(entry.reason)box.append(el('p',entry.reason));
  if(t){
   const line=(label,items)=>{if(items.length)box.append(el('p',label+' · '+items.join(' / ')));};
   line(family(t.type),[t.themeCategory,t.quote].filter(Boolean));
   line('Powers',t.powerTags.filter(Boolean));
   line('Weaknesses',[t.weaknessTag,...t.moreWeaknesses||[]].filter(Boolean));
   line('Improvements',(t.perks||[]).map(p=>p.name));
   line('Combos',(entry.combos||[]).map(c=>c.name));
   line('Earlier marks',(t.markNotes||[]).filter(note=>note&&note!==entry.reason));
  }
  ui.body.append(box);
 }
 for(const t of s.themes)if(t.markNotes?.some(Boolean))ui.body.append(el('p',t.name+' · '+t.markNotes.filter(Boolean).join(' / ')));
 if(!ui.body.children.length)ui.body.append(el('p','Story notes, replaced themes and chosen Moments will appear here. Your JSON export includes them.'));
 ui.show();
}
function choose(s,commit){
 const ui=panel('Evolution · '+s.momentsReady+' ready','Choose a Moment','Confirm reward');
 const options=Object.entries(rewards).filter(([kind])=>remaining(s,kind)>0);
 if(!options.length){
  ui.body.append(el('p','You’ve taken every listed reward. Work with your MC on what comes next.'));
  ui.submit.remove();ui.show();return;
 }
 const sel=menu(ui.body,'Reward',[['','Choose one'],...options.map(([k,v])=>[k,k==='drive'?v+' · '+remaining(s,k)+' left':v])]);
 const fields=el('section');ui.body.append(fields);
 let read;
 sel.onchange=()=>{
  const k=sel.value;fields.replaceChildren();ui.submit.disabled=!k;
  const hint=text=>fields.append(el('p',text));
  if(!k){hint('Each reward is available once. Permanent Overdrive can be chosen for three different moves.');return;}
  if(k==='drive'){
   hint('On a 12+ this move gets its Overdrive effect, even without a theme tag.');
   const move=menu(fields,'Core Move',Object.entries(moves).filter(([id])=>!permanent(s,id)));
   read=()=>({move:move.value});
  }else if(k==='broad'){
   hint('Add a new, versatile power. Check with the MC that you’ll have at most two broad tags.');
   const theme=menu(fields,'Theme',s.themes.flatMap((t,i)=>t.crossing?[]:[[i,heading(t,i)]]));
   const tag=field(fields,'New broad power tag');
   read=()=>({slot:Number(theme.value),detail:tag.value});
  }else if(k==='makeover'){
   hint('Pick a new color or rebuild full themes. Rebuilt themes keep their upgrade value as unspent upgrades. This awards no Evolution.');
   const color=field(fields,'Hero color · hex');color.value=s.themeColor;
   const changes=new Map();
   s.themes.forEach((t,i)=>{
    if(t.crossing)return;
    const label=el('label',null,'weak-option'),cb=el('input'),box=el('div');
    cb.type='checkbox';label.append(cb,'Rebuild '+heading(t,i));fields.append(label,box);
    cb.onchange=()=>{box.replaceChildren();changes.delete(i);if(cb.checked)changes.set(i,themeFields(box,t.type,s,3));};
   });
   read=()=>({color:color.value,rebuild:[...changes].map(([slot,get])=>({slot,form:get()}))});
  }else{
   hint(k==='house'||k==='merge'?'This records retirement. Discuss it with your MC first. Your sheet remains available.':
    k==='awaken'?'Record the Queerz you helped awaken. Develop the NPC and any emerging Sidekick with your MC.':
    'Record this Add-On here. Keep its separate folio with the MC. Only one Add-On is active per scene.');
   const note=field(fields,'What did you decide? · Private');note.maxLength=240;
   read=()=>({detail:note.value});
  }
 };
 sel.onchange();
 ui.show(()=>{
  const f={kind:sel.value,...read()};
  const indices=f.kind==='broad'?[f.slot]:(f.rebuild||[]).map(r=>r.slot);
  commit(claim(s,f,moves),indices);
 });
}
export function renderJourney(s,commit){
 let bar=document.getElementById('journey');
 if(!bar){
  bar=el('section',null,'journey');bar.id='journey';
  document.querySelector('.folio-container').before(bar);
 }
 const n=s.evolution||0,m=s.momentsReady||0;
 const meter=el('div',null,'journey-meter');meter.setAttribute('aria-hidden','true');
 for(let i=0;i<5;i++)meter.append(el('span',i<n?'✓':''));
 bar.replaceChildren(el('strong','Evolution '+n+'/5'),meter);
 if(m)bar.append(button('Choose Moment ('+m+')',()=>choose(s,commit),'grow-button gold'));
 else bar.append(el('span','Five marks earn a Moment.'));
 const state=s.themes.find(t=>t.crossing)?.crossing;
 if(state||s.retired)bar.append(el('strong',state||'Retired'));
 bar.append(button('History'+(s.journey?.length?' ('+s.journey.length+')':''),()=>history(s)));
}
