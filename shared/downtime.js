// Player Moves p. 2 and Demo Game p. 33. Realness uses Release on current sheets.
import {gain} from './progression.js';
import {track,mark} from './evolution.js';

export const activities={
 train:['Train Rainbow','Gain 1 Growth or clear 1 Shade.'],
 attend:['Tend to Realness','Gain 1 Growth or clear 1 Release.'],
 care:['Give care','Ask the MC to reduce your statuses or help someone else.'],
 deepen:['Deepen a relationship','Split 3 points between Clues and Juice.'],
 prepare:['Prepare for action','Get 3 Juice to make something for your next scene.'],
 recover:['Recover from action','Restore every burnt power and weakness.']
};
export const node=(tag,text,cls)=>{
 const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;
};
export function button(label,run,gold=false){
 const b=node('button',label,'grow-button'+(gold?' gold':''));b.type='button';b.onclick=run;return b;
}
export function menu(parent,label,entries){
 const wrap=node('label',label),select=node('select');
 for(const [id,name] of entries)select.add(new Option(name,id));
 wrap.append(select);parent.append(wrap);return select;
}
export function dialog(title){
 const d=node('dialog',null,'grow-dialog rest-dialog'),body=node('div',null,'grow-pane');
 const top=node('div',null,'rest-line'),close=button('Close',()=>d.close());
 top.append(node('h2',title),close);body.append(top);d.append(body);d.setAttribute('aria-label',title);
 d.onclose=()=>d.remove();document.body.append(d);
 return {d,body};
}
export const burnt=s=>s.themes.reduce((n,t)=>n+t.burntPowerTags.filter(Boolean).length+Number(!!t.burntWeakness),0);
export const label=(t,i)=>t.name||'Theme '+(i+1);
export function describe(e){
 if(!e)return 'Choosing';
 if(e.result)return e.result;
 if(e.kind==='care')return e.state==='cancelled'?'Care request closed':e.other?'Care for someone else':'Self-care';
 if(e.kind==='deepen')return '+'+e.clues+' Clues · +'+(3-e.clues)+' Juice';
 if(e.kind==='prepare')return 'Prepare · +3 Juice';
 if(e.kind==='recover')return 'Restore all burnt tags';
 return (e.theme==='Unnamed Theme'?'Theme '+(e.slot+1):e.theme)+' · '+(e.both?'+1 Growth and −1 Release':e.effect==='growth'?'+1 Growth':e.effect==='shade'?'−1 Shade':'−1 Release');
}
export function eligibleStatuses(list){
 return list.flatMap((item,index)=>{
  const name=typeof item==='string'?item.replace(/-[1-6]$/,''):item.name;
  const before=typeof item==='string'?-Number(item.match(/-([1-6])$/)?.[1]):item.modifier??(item.positive?1:-1)*item.tier;
  return name&&Number.isInteger(before)&&before<0&&before>=-6?[{name,index,before}]:[];
 });
}
export function careFields(parent,list,source){
 const rows=eligibleStatuses(list).map(c=>{
  const opts=[[c.before,'Keep at tier '+(-c.before)]];
  for(let v=c.before+1;v<0;v++)opts.push([v,'Reduce to tier '+(-v)]);
  opts.push([0,'Remove']);
  const pick=menu(parent,c.name+' · tier '+(-c.before)+' · '+source,opts);
  return ()=>({...c,after:Number(pick.value)});
 });
 return ()=>rows.map(get=>get()).filter(c=>c.after!==c.before);
}
export function adjust(list,changes){
 return list.flatMap((item,i)=>{
  const c=changes.find(c=>c.index===i);
  if(!c)return [item];
  const match=eligibleStatuses([item])[0];
  if(!match||match.name!==c.name||match.before!==c.before)return [item];
  if(!c.after)return [];
  if(typeof item==='string')return [c.name+c.after];
  return [{...item,tier:-c.after,modifier:c.after,positive:false,rawString:c.name+c.after}];
 });
}
export function applyActivity(s,e){
 if(s.restLog?.some(r=>r.key===e.key))return false;
 if(e.characterId!==s.characterId)throw Error('Open the character that chose this activity.');
 const t=s.themes[e.slot];
 if(e.changes){
  s.currentStatuses=[...adjust(s.currentStatuses.filter(q=>!q.mcCreated),e.changes),...s.currentStatuses.filter(q=>q.mcCreated)];
 }else if(e.kind==='recover'){
  for(const t of s.themes){t.burntPowerTags.fill(false);t.burntWeakness=false;}
  s.burntTags=[];
 }else if(e.kind==='train'||e.kind==='attend'){
  if(!t||t.crossing||t.type!==(e.kind==='train'?'rainbow':'anchor')||
    (t.name||'Unnamed Theme')!==e.theme)throw Error('The theme changed. Reopen the original sheet.');
  if((e.both||e.effect===track(t))&&t[track(t)]>0)mark(t,'',true);
  if(e.both||e.effect==='growth')gain(t);
 }else if(e.kind==='prepare')s.juice+=3;
 else if(e.kind==='deepen'){s.clues+=e.clues;s.juice+=3-e.clues;}
 else throw Error('Check this activity with your MC.');
 const summary=e.changes?'Care received':describe(e);
 s.restLog=[...(s.restLog||[]).slice(-63),{key:e.key,summary}];
 return true;
}
// Write the receipt and changed fields together. Do not save unrelated edits.
export function persistActivity(storage,s,e){
 const key='queerz-player-sheets-v1',rows=JSON.parse(storage.getItem(key)||'[]');
 const hero=rows.find(r=>r.characterId===s.characterId);
 if(!hero?.themes||hero.themes.length!==4)return false;
 if(hero.restLog?.some(r=>r.key===e.key))return true;
 if(e.changes)hero.currentStatuses=s.currentStatuses.filter(q=>!q.mcCreated);
 else if(e.kind==='recover'){
  for(const t of hero.themes){t.burntPowerTags?.fill(false);t.burntWeakness=false;}
  hero.burntTags=[];
 }else if(e.kind==='prepare'||e.kind==='deepen'){
  hero.juice=s.juice;hero.pendingJuice=s.pendingJuice||0;
  if(e.kind==='deepen')hero.clues=s.clues;
 }else{
  const t=s.themes[e.slot];
  for(const k of ['growth','upgrades',track(t),'markNotes'])hero.themes[e.slot][k]=t[k];
 }
 hero.restLog=s.restLog;
 storage.setItem(key,JSON.stringify(rows));return true;
}

// The award was saved when the activity resolved. Commit only the new purchases
// and their cost, leaving unrelated edits, other heroes and MC effects alone.
export function persistPurchases(storage,s,key,storyStart,statusStart){
 const library='queerz-player-sheets-v1',rows=JSON.parse(storage.getItem(library)||'[]');
 const hero=rows.find(r=>r.characterId===s.characterId);
 const receipt=hero?.restLog?.find(r=>r.key===key);
 if(!receipt||receipt.spent)return false;
 for(const [field,start] of [['storyTags',storyStart],['currentStatuses',statusStart]]){
  (hero[field]??=[]).push(...s[field].slice(start).filter(t=>!t.mcCreated));
 }
 receipt.spent=true;
 hero.juice=s.juice;hero.pendingJuice=s.pendingJuice||0;
 storage.setItem(library,JSON.stringify(rows));
 const live=s.restLog.find(r=>r.key===key);
 if(live)live.spent=true;
 return true;
}
