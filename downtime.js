import {sendRound} from './rest-sync.js';
import {activeTable} from './table-session.js';
import {broadcastPlayerToMc} from './firebase-broadcast.js';
import {node,button,dialog,menu,activities,label,burnt,applyActivity,persistActivity,describe,careFields} from './shared/downtime.js';
import {track} from './shared/evolution.js';

export function playerDowntime(s,refresh,notify,spend,changed){
 const bar=document.getElementById('restBar'),open=document.getElementById('restOpen'),status=document.getElementById('restStatus');
 let round=null,modal=null,sending=false,last='',warning='';
 const pending=new Set();
 function draw(){
  const e=round?.entry,live=!!activeTable,ready=round?.open;
  bar.classList.toggle('rest-active',!!ready);
  open.disabled=!!(live&&!ready&&!e);
  open.textContent=!live?'Downtime':e?'View downtime':ready?'Choose activity':'Downtime';
  changed?.(round);
  status.textContent=(warning?warning+' · ':'')+(e?(e.characterId!==s.characterId?'This seat already chose an activity.':
    (e.state==='waiting'?'Waiting for the MC · ':e.state==='done'?(ready?'Done · ':'Last break · '):e.state==='cancelled'?'Closed · ':'Applying · ')+describe(e)):
    !live?'Playing solo? Choose one activity per break.':ready?'Pick one activity. Tell the table how it happens.':'Your MC opens the next break.');
 }
 async function deliver(e){
  if(e.characterId!==s.characterId||pending.has(e.key))return;
  pending.add(e.key);
  const table=activeTable,id=round?.id;
  try{
   const fresh=applyActivity(s,e);
   if(fresh){
    let saved=false;
    try{saved=persistActivity(localStorage,s,e);}catch{}
    warning=saved?'':'Save character or export JSON to keep this result.';
    refresh(e);
    notify((e.changes?'Care received':describe(e))+(saved?'':' · '+warning));
    const juice=e.kind==='deepen'?3-e.clues:e.kind==='prepare'?3:0;
    if(juice&&!document.querySelector('dialog[open]'))spend(activities[e.kind][0],juice,{statusOnly:e.kind==='deepen',restKey:e.key});
   }
   if(table){
    if(!await broadcastPlayerToMc(s))throw Error('Could not send your result. Retry sync.');
    if(table!==activeTable||s.characterId!==e.characterId)return;
    await sendRound(table,{id,key:e.key,characterId:e.characterId,action:'ack'});
   }
  }catch(error){warning=error.message;notify(warning);}
  finally{pending.delete(e.key);draw();}
 }
 function receive(value){
  const e=value?.entry;
  const sig=[value?.id,value?.open,e?.key,e?.state,s.characterId].join('/');
  if(last!==sig){
   if(modal?.open)modal.close();
   if(e?.state==='done'&&e.kind==='care'&&e.characterId===s.characterId)notify(describe(e));
   last=sig;
  }
  if(round?.id!==value?.id||warning==='Could not read downtime.')warning='';
  round=value;
  s.downtimeUnlocked=!!value?.open;
  if(e?.state==='applying'&&e.kind!=='care')deliver(e);
  for(const change of value?.deliveries||[])deliver(change);
  draw();
 }
 function bind(){
  modal?.close();round=null;warning='';last='';draw();
  const table=activeTable;
  if(table)table.listen(table.ref('desk/to/'+table.uid+'/round'),snap=>receive(snap.val()),()=>{warning='Could not read downtime.';draw();});
 }
 function show(preselect){
  if(modal?.open)return;
  const table=activeTable,id=round?.id,hero=s.characterId,e=round?.entry;
  const {d,body}=dialog('Downtime');modal=d;
  const error=node('p',null,'grow-error');error.setAttribute('role','alert');
  if(warning&&round?.deliveries?.length)body.append(button('Retry care sync',()=>{d.close();warning='';receive(round);}));
  if(table&&(!round?.open||e)){
   body.append(node('p',status.textContent));
   if(!round?.open)body.append(node('p','Your MC opens the next break.'));
   if(e?.characterId===hero){
    if(e.note)body.append(node('p',e.note));
    if(e.state==='waiting')body.append(button('Withdraw request',async()=>{
     try{await sendRound(table,{id,action:'withdraw',key:e.key,characterId:hero});d.close();}
     catch(err){error.textContent=err.message;}
    }));
    if(e.state==='applying'&&e.kind!=='care')body.append(button('Retry sync',()=>{d.close();warning='';deliver(e);}));
   }
   body.append(error);d.showModal();return;
  }
  const grid=node('div',null,'rest-grid'),fields=node('section'),results=node('p',null,'rest-summary');
  const note=node('input'),caption=node('label','Scene note · '+(table?'shared with the MC':'optional'));
  note.maxLength=160;note.placeholder='What do you do during the break?';caption.append(note);
  const confirm=button(table?'Confirm activity':'Apply activity',submit,true);
  confirm.disabled=true;
  body.append(node('p',table?'Choose one activity. You can switch until you confirm.':'One activity per break. Agree on timing and care with your MC.'),grid,fields,caption,results,error,confirm);
  let choice,localCare;
  function select(kind){
   choice={kind};localCare=null;confirm.disabled=false;error.textContent='';
   for(const b of grid.children)b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
   fields.replaceChildren();results.textContent=activities[kind][1];note.placeholder='What do you do during the break?';
   confirm.textContent=kind==='care'&&table?'Ask MC for care':table?'Confirm activity':'Apply activity';
   if(kind==='train'||kind==='attend'){
    const eligible=s.themes.flatMap((t,i)=>!t.crossing&&t.type===(kind==='train'?'rainbow':'anchor')?
      [[i,label(t,i)+' · '+t.growth+'/3 Growth · '+(t[track(t)]||0)+'/3 '+(kind==='train'?'Shade':'Release')]]:[]);
    if(!eligible.length){results.textContent='You have no active theme of this type.';confirm.disabled=true;return;}
    const themes=menu(fields,'Theme',eligible);
    function benefits(){
     while(fields.children.length>1)fields.lastElementChild.remove();
     const i=Number(themes.value),t=s.themes[i],key=track(t);
     choice.slot=i;choice.theme=t.name||'Unnamed Theme';
     choice.both=kind==='attend'&&t.release>0&&!!t.perks?.some(p=>p.name==='Better Together Forever');
     const opts=[['growth',t.growth===2?'Gain 1 Growth and earn an upgrade':'Gain 1 Growth']];
     if(t[key]>0&&!choice.both)opts.push([key,'Clear 1 '+(key==='shade'?'Shade':'Release')]);
     const benefit=menu(fields,'Benefit',opts);
     function preview(){
      choice.effect=benefit.value;
      results.textContent=choice.both?'Better Together Forever · Gain Growth and clear 1 Release.':
       choice.effect==='growth'?t.growth===2?'You’ll earn an upgrade on this theme.':'Growth after this break · '+(t.growth+1)+'/3':
        (key==='shade'?'Shade':'Release')+' after this break · '+(t[key]-1)+'/3';
     }
     benefit.onchange=preview;preview();
    }
    themes.onchange=benefits;benefits();
   }else if(kind==='deepen'){
    const split=menu(fields,'Three points',[0,1,2,3].map(n=>[n,n+' Clues · '+(3-n)+' Juice']));
    split.onchange=()=>{choice.clues=Number(split.value);results.textContent='Use Clues to learn about them and Juice to strengthen the bond.';};
    split.onchange();note.placeholder='Who do you spend time with?';
   }else if(kind==='recover'){
    const count=burnt(s);confirm.disabled=!count;
    results.textContent=count?'Restore '+count+' burnt tag'+(count===1?'':'s')+'.':'All your tags are ready.';
   }else if(kind==='care'){
    if(table){
     const target=menu(fields,'Who gets care?',[[0,'My hero'],[1,'Someone else']]);
     target.onchange=()=>{choice.other=target.value==='1';note.placeholder=choice.other?'Name the person you’re helping':'How do you take care of yourself?';};
     target.onchange();
    }else{
     localCare=careFields(fields,s.currentStatuses.filter(q=>!q.mcCreated),'Your sheet');
     results.textContent='Set the reductions agreed with your MC. For another hero, adjust their own sheet.';
    }
   }
  }
  for(const [kind,[name,hint]] of Object.entries(activities)){
   const b=button(name,()=>select(kind));b.dataset.kind=kind;b.setAttribute('aria-pressed','false');
   b.append(node('span',hint));grid.append(b);
  }
  async function submit(){
   if(sending||confirm.disabled)return;
   const selected={...choice,characterId:hero,key:crypto.randomUUID(),note:note.value.trim()};
   if(!s.name.trim()){error.textContent='Name your hero on the sheet first.';return;}
   if(selected.other&&!selected.note){error.textContent='Include the name of the person you’re helping.';note.focus();return;}
   if(localCare)selected.changes=localCare();
   sending=true;confirm.disabled=true;warning='';
   try{
    if(table){
     if(!await broadcastPlayerToMc(s))throw Error('Unable to send your sheet. Try again.');
     if(!d.open||hero!==s.characterId||activeTable!==table||id!==round?.id)return;
     await sendRound(table,{...selected,id,action:'choose'});
     d.close();
    }else{d.close();await deliver(selected);}
   }catch(err){error.textContent=err.message;}
   finally{sending=false;confirm.disabled=false;}
  }
  if(preselect)select(preselect);
  d.showModal();
 }
 open.onclick=()=>show();
 document.getElementById('recoverBtn').onclick=()=>show('recover');
 draw();
 return {bind,restore:()=>receive(round)};
}
