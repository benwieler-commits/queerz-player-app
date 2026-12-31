import test from 'node:test';
import assert from 'node:assert/strict';
import {applyActivity,adjust,eligibleStatuses,describe,persistActivity} from '../shared/downtime.js';
const uuid=()=>crypto.randomUUID();
const theme=(type,name)=>({type,name,growth:2,locked:true,release:1,shade:1,markNotes:['a'],burntPowerTags:[true,false],burntWeakness:true});
function hero(id='aster'){
 return {characterId:id,name:id,characterLocked:true,juice:1,clues:0,themes:[theme('rainbow','Sun'),theme('anchor','Job'),theme('rainbow','Sky'),theme('anchor','Family')],
  currentStatuses:[{name:'Tired',modifier:-3},{name:'Brave',modifier:2}],burntTags:[{type:'power',themeIndex:0}],storyTags:[{name:'Key'}]};
}
test('Locked themes support one track benefit and Better Together Forever supports both',()=>{
 for(const [slot,kind,track,name] of [[0,'train','shade','Sun'],[1,'attend','release','Job']]){
  const s=hero(),t=s.themes[slot];
  const e={slot,kind,effect:track,theme:name,key:uuid(),characterId:'aster'};
  applyActivity(s,e);assert.equal(t[track],0);assert.deepEqual(t.markNotes,[]);assert.equal(t.growth,2);
  assert.equal(applyActivity(s,e),false);
  applyActivity(s,{...e,key:uuid(),effect:'growth'});assert.equal(t.growth,0);assert.equal(t.upgrades,1);assert(t.locked);
 }
 const s=hero();applyActivity(s,{slot:1,kind:'attend',effect:'growth',theme:'Job',key:uuid(),characterId:'aster',both:true});
 assert.equal(s.themes[1].release,0);assert.equal(s.themes[1].upgrades,1);
});
test('Recover clears all burnt slots and weaknesses even if an old burn list was incomplete',()=>{
 const s=hero();applyActivity(s,{key:uuid(),kind:'recover',characterId:'aster'});
 assert.equal(s.burntTags.length,0);
 for(const t of s.themes){assert(!t.burntWeakness);assert(!t.burntPowerTags.some(Boolean));}
 assert.equal(s.storyTags[0].name,'Key');assert.equal(s.currentStatuses.length,2);
});
test('Each relationship split, preparation and reload grant exactly three total points',()=>{
 for(let clues=0;clues<=4;clues++){
  const e={kind:clues===4?'prepare':'deepen',clues,key:uuid(),characterId:'aster'};
  const s=hero();let value=JSON.stringify([s,hero('other')]);
  const local={getItem:()=>value,setItem:(_,v)=>value=v};
  applyActivity(s,e);assert.equal(s.clues+s.juice,4);
  assert(persistActivity(local,s,e));
  const [reloaded,untouched]=JSON.parse(value);
  assert.equal(applyActivity(reloaded,e),false);assert.equal(reloaded.juice,s.juice);assert.equal(untouched.juice,1);
  assert.match(describe(e),/Juice/);
 }
});
test('Only matching negative statuses can be reduced or removed, including legacy MC strings',()=>{
 const items=['Tired-3',{name:'Brave',modifier:2},{name:'Sad',modifier:-2,tier:2,isOngoing:true}];
 const [a,b]=eligibleStatuses(items);
 const updated=adjust(items,[{...a,after:0},{...b,after:-1}]);
 assert.deepEqual(updated,[items[1],{name:'Sad',modifier:-1,tier:1,isOngoing:true,positive:false,rawString:'Sad-1'}]);
 const s=hero(),e={key:uuid(),changes:[{...a,after:-2}],characterId:'aster'};
 applyActivity(s,e);assert.equal(s.currentStatuses[0].modifier,-2);
 assert.equal(applyActivity(s,e),false);assert.equal(s.currentStatuses[1].modifier,2);
});

import {persistPurchases} from '../shared/downtime.js';
test('Immediate Juice spending saves the cost and new purchase once, without unrelated edits',()=>{
 const s=hero(),e={kind:'prepare',key:uuid(),characterId:'aster'};
 let val=JSON.stringify([s]);
 const local={getItem:()=>val,setItem:(_,v)=>val=v};
 applyActivity(s,e);persistActivity(local,s,e);
 const from=s.storyTags.length;
 s.juice-=2;s.storyTags.push({name:'Gloves',playerCreated:true});s.notes='unsaved';
 assert(persistPurchases(local,s,e.key,from,2));
 assert.equal(persistPurchases(local,s,e.key,from,2),false);
 const [after]=JSON.parse(val);
 assert.equal(after.juice,2);assert.equal(after.notes,undefined);assert.equal(after.storyTags.length,2);
 assert.equal(applyActivity(after,e),false);
});


import {corrections} from '../corrections.js';
test('A correction restores the matching change, preserves later MC tags and rejects stale requests',()=>{
 const t={uid:'u'},s=hero('u'),h=corrections();
 h.reset(t,s);s.juice++;h.observe(t,s);
 const request=()=>({uid:t.uid,characterId:s.characterId,id:uuid(),key:h.status(t,s).correction.key,state:'issued'});
 const delivered=request();
 s.storyTags.push({mcCreated:true,name:'Keep me'});
 let saved=JSON.stringify([s]);
 const storage={getItem:()=>saved,setItem:(_,value)=>saved=value};
 assert.match(h.apply(t,s,delivered,storage),/MC undid/);
 assert.equal(s.juice,1);assert.equal(s.storyTags.at(-1).name,'Keep me');assert.equal(JSON.parse(saved)[0].juice,1);
 assert.equal(h.apply(t,s,delivered),undefined);
 s.clues++;h.observe(t,s);const next=request();s.clues++;
 assert.match(h.apply(t,s,next),/Sheet changed/);assert.equal(s.clues,2);
});
test('Undoing a theme change preserves bound objects and private notes',()=>{
 const h=corrections(),t={uid:'a'},s=hero(),theme=s.themes[0];
 h.reset(t,s);theme.growth=3;h.observe(t,s);theme.name='Comet';s.notes='Private';
 const q=()=>({id:uuid(),uid:t.uid,characterId:s.characterId,state:'issued',key:h.status(t,s).correction.key});
 assert(!JSON.stringify(h.status(t,s)).includes('Private'));
 h.apply(t,s,q());assert.equal(theme.name,'Sun');assert.equal(theme.growth,3);
 h.apply(t,s,q());assert.equal(theme.growth,2);assert.equal(s.notes,'Private');
});
