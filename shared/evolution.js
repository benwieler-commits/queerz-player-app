// Creator Guide pp. 90–95. The four core slots keep stable IDs for both clients.
export const track=t=>t.type==='rainbow'?'shade':'release';
export const family=type=>type==='rainbow'?'Rainbow':'Realness';
export const opposite=t=>t.type==='rainbow'?'anchor':'rainbow';
export const marks=(s,n)=>{
 const total=(s.evolution||0)+n;
 s.evolution=total%5;
 s.momentsReady=(s.momentsReady||0)+Math.floor(total/5);
};
export const rewards={
 drive:'Permanent Overdrive', broad:'Another broad power tag', awaken:'Awaken a new Queerz',
 makeover:'Color change or makeover', mecha:'Mecha', sidekick:'Sidekick', space:'Space',
 merge:'Merge with the Rainbow Empathy', house:'Start your own House'
};
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const text=v=>typeof v==='string'?v.replaceAll('<','‹').replaceAll('>','›').trim().slice(0,240):'';
const count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
export function normalize(s){
 s.momentsReady=count(s.momentsReady);
 s.evolution=count(s.evolution);
 marks(s,0);
 s.journey=Array.isArray(s.journey)?s.journey.filter(e=>e&&typeof e.title==='string'&&(!e.theme||Array.isArray(e.theme.powerTags))):[];
 s.moments=Array.isArray(s.moments)?s.moments.filter(m=>m&&Object.hasOwn(rewards,m.kind)):[];
 for(const t of s.themes){
  for(const k of ['release','shade'])t[k]=Math.min(3,count(t[k]));
  t.markNotes=Array.isArray(t.markNotes)?t.markNotes.slice(0,3).map(text):[];
  if(!['Icon','Basic'].includes(t.crossing))delete t.crossing;
 }
}
export function extras(t){
 const powers=t.powerTags.filter(p=>text(p)).length;
 const weaknesses=[t.weaknessTag,...t.moreWeaknesses||[]].filter(p=>text(p)).length;
 return [Math.max(0,powers-3),Math.max(0,weaknesses-1),t.perks?.length||0];
}
export const points=t=>1+extras(t).reduce((a,b)=>a+b,0);
export function boundary(s,i){
 const t=s.themes[i];
 if(t.crossing||s.themes.some(x=>x.crossing))return '';
 return s.themes.filter(x=>x.type===t.type).length===1?(t.type==='rainbow'?'Basic':'Icon'):'';
}
export function mark(t,reason,undo=false){
 const key=track(t);
 check(!t.crossing,'Discuss the return with your MC first.');
 const n=t[key]||0;
 check(undo?n>0:n<3,undo?'Nothing to undo.':'Resolve this theme first.');
 t.markNotes=Array.from({length:n},(_,i)=>t.markNotes?.[i]||'');
 if(undo)t.markNotes.pop();else t.markNotes.push(text(reason));
 t[key]=t.markNotes.length;
}
function log(s,title,data={}){
 (s.journey??=[]).push({title,at:new Date().toISOString(),...data});
}
function removeOld(s,i,next,title,reason,earned){
 const t=s.themes[i];
 const related=c=>c.tags.some(tag=>typeof tag==='object'?Number(tag.themeIndex)===i:
  String(tag).startsWith('theme'+i+'-')||t.powerTags.includes(tag));
 const combos=(s.tagCombos||[]).filter(related);
 log(s,title,{reason:text(reason),slot:i,earned,theme:structuredClone(t),combos:structuredClone(combos)});
 s.tagCombos=(s.tagCombos||[]).filter(c=>!combos.includes(c));
 s.burntTags=(s.burntTags||[]).filter(tag=>Number(tag.themeIndex)!==i);
 s.clickedTags=[];s.activeCombo=null;s.usedWeakness=false;
 // Keep the object used by the input handlers.
 for(const k of Object.keys(t))delete t[k];
 Object.assign(t,next);
 if(s.themes[s.signatureThemeIndex]?.type!=='rainbow'||s.themes[s.signatureThemeIndex]?.crossing)
   s.signatureThemeIndex=s.themes.findIndex(v=>!v.crossing&&v.type==='rainbow');
}
function create(s,type,form,slots){
 const fields=['name','quote','weaknessTag'].map(k=>text(form[k]));
 const tags=Array.from({length:slots},(_,i)=>text(form.powers?.[i]));
 check([...fields,...tags].every(Boolean),'Complete the theme, motivation and tags.');
 check(new Set(tags.map(tag=>tag.toLowerCase())).size===slots,'Use different power tags.');
 return {type,name:fields[0],quote:fields[1],weaknessTag:fields[2],themeCategory:text(form.category),
  powerTags:tags.concat(Array(6-slots).fill('')),unlockedTags:slots,burntPowerTags:Array(6).fill(false),
  burntWeakness:false,moreWeaknesses:[],perks:[],growth:0,shade:0,release:0,locked:!!s.characterLocked,
  upgrades:0,emerging:slots===1};
}
export function replaceTheme(s,i,form){
 const t=s.themes[i],key=track(t),returning=t.crossing;
 check(returning||t[key]===3,'This theme needs three marks.');
 check(returning||!s.themes.some(v=>v.crossing),'Resolve Iconhood or Basichood with the MC first.');
 const state=boundary(s,i),earned=returning?0:points(t),old=t.name||'Theme '+(i+1);
 let next;
 if(state){
  next={type:t.type,crossing:state,name:'Became '+(state==='Icon'?'an Icon':'Basic'),quote:'',weaknessTag:'',
    powerTags:Array(6).fill(''),burntPowerTags:Array(6).fill(false),unlockedTags:0,growth:0,shade:0,release:0,locked:true};
 }else next=create(s,returning?t.type:opposite(t),form,returning?3:1);
 const title=returning?'Returned from '+returning+' · '+next.name:old+' → '+next.name;
 removeOld(s,i,next,title,form.reason||t.markNotes?.[2],earned);
 marks(s,earned);
 return title;
}
export const permanent=(s,move)=>!!move&&s.moments?.some(m=>m.kind==='drive'&&m.move===move);
export function remaining(s,kind){
 return (kind==='drive'?3:1)-(s.moments||[]).filter(m=>m.kind===kind).length;
}
export function claim(s,f,moves){
 const {kind,move,slot}=f,detail=text(f.detail);
 check(s.momentsReady>0,'No Moment available.');
 check(Object.hasOwn(rewards,kind)&&remaining(s,kind)>0,'Choose an available reward.');
 const t=s.themes[slot];
 let title=rewards[kind];
 if(kind==='drive'){
  check(Object.hasOwn(moves,move)&&!permanent(s,move),'Choose a different Core Move.');
  title+=' · '+moves[move];
 }else if(kind==='broad'){
  check(t&&!t.crossing&&detail&&!t.powerTags.includes(detail),'Pick a theme and give the new tag a distinct name.');
  let j=t.unlockedTags;
  while(t.powerTags[j])j++;
  t.powerTags[j]=detail;t.burntPowerTags[j]=false;t.unlockedTags=j+1;t.broadTag=detail;
  title+=' · '+t.name;
 }else if(kind==='makeover'){
  check(/^#[0-9a-f]{6}$/i.test(f.color),'Choose a color.');
  const changes=(f.rebuild||[]).map(({slot,form})=>{
   const original=s.themes[slot];
   check(original&&!original.crossing,'Select an active theme.');
   const next=create(s,original.type,form,3);
   next.upgrades=(original.upgrades||0)+points(original)-1;
   return {slot,next};
  });
  check(changes.length||s.themeColor?.toLowerCase()!==f.color.toLowerCase(),'Change your color or rebuild a theme.');
  for(const {slot,next} of changes)removeOld(s,slot,next,'Makeover · '+s.themes[slot].name+' → '+next.name,detail,0);
  s.themeColor=f.color;
 }else{
  check(detail,'Describe the choice you made with the MC.');
  if(kind==='merge'||kind==='house')s.retired=kind;
 }
 const entry={kind,title,detail,...(kind==='drive'?{move}:{})};
 (s.moments??=[]).push(entry);
 s.momentsReady--;
 log(s,title,{reason:detail});
 return title;
}
export function publicJourney(s){
 const event=s.journey?.at(-1);
 return {ready:s.momentsReady||0,latest:event?.title||'',at:event?.at||'',
  rewards:(s.moments||[]).map(m=>m.title),state:s.themes.find(t=>t.crossing)?.crossing||(s.retired?'Retired':'')};
}

// Only the changed portions of an existing character are autosaved.
export function storeJourney(storage,s,indices,trackOnly){
 const key='queerz-player-sheets-v1',rows=JSON.parse(storage.getItem(key)||'[]');
 const row=rows.find(r=>r.characterId===s.characterId);
 if(!row||row.themes?.length!==4)return false;
 for(const i of indices){
  if(trackOnly){
   for(const k of ['shade','release','markNotes'])row.themes[i][k]=s.themes[i][k];
  }else row.themes[i]=s.themes[i];
 }
 if(!trackOnly){
  for(const k of ['evolution','momentsReady','moments','journey','retired','themeColor','signatureThemeIndex'])row[k]=s[k];
  if(indices.length){
   row.tagCombos=s.tagCombos;row.burntTags=s.burntTags;
  }
 }
 storage.setItem(key,JSON.stringify(rows));
 return true;
}
