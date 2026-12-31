import test from 'node:test';
import assert from 'node:assert/strict';
import {gain,upgrade,books,weaknesses,sameTags,selected,overdrive,families} from '../shared/progression.js';
import {burnChoices,applyBurnout,rolledSlots} from '../shared/burnout.js';

const sample=()=>({characterId:'hero',themes:['rainbow','anchor'].map((type,i)=>({type,themeCategory:i?'Goal':'Signature',
  powerTags:['Light','Voice','Shield','',''],unlockedTags:3,burntPowerTags:[],weaknessTag:'Rash',growth:2,upgrades:0,locked:true,shade:2,release:2})),
  clickedTags:[],storyTags:[],evolution:0});
test('Both families can bank upgrades, keep surplus Growth and spend one credit per choice',()=>{
 const s=sample();
 for(const [i,t] of s.themes.entries()){
  assert.equal(gain(t),1);assert.equal(t.growth,0);assert.equal(t.unlockedTags,3);
  assert.equal(gain(t,4),1);assert.equal(t.growth,1);assert.equal(t.upgrades,2);
  assert.throws(()=>upgrade(s,i,{kind:'power',text:' '}));
  upgrade(s,i,{kind:'power',text:'Mirror'});
  assert.equal(t.powerTags[3],'Mirror');assert.equal(t.locked,true);
  upgrade(s,i,{kind:'reset'});assert.equal(t[i?'release':'shade'],0);
  assert.throws(()=>upgrade(s,i,{kind:'evolution'}));assert.equal(s.evolution,0);
 }
 gain(s.themes[0],2);upgrade(s,0,{kind:'evolution'});assert.equal(s.evolution,1);
});
test('All eleven books offer five unique choices and learn each only once',()=>{
 assert.equal(Object.keys(books).length,11);
 for(const [book,entries] of Object.entries(books)){
  const s=sample(),t=s.themes[0];t.upgrades=6;t.themeCategory=book;
  t.type=families.rainbow.includes(book)?'rainbow':'anchor';
  assert.equal(entries.length,5);
  for(const [name] of entries){
   const c={kind:'perk',name,gear:'To Me!',move:'care',text:'An answer'};
   upgrade(s,0,c);assert.throws(()=>upgrade(s,0,c));
  }
  assert.equal(t.upgrades,1);assert.equal(t.perks.length,5);
 }
});
test('Signature defense excludes MC burnout and still tracks a protected tag on rolls',()=>{
 const s=sample();s.themes[0].upgrades=2;s.selectedMove='care';s.clickedTags=['theme0-power0'];
 const tag=burnChoices(s)[0];upgrade(s,0,{kind:'perk',name:'I Know Who I Am'});
 assert.equal(applyBurnout(s,tag,'cost'),false);assert.equal(burnChoices(s).length,3);
 assert.equal(rolledSlots(s).length,1);
 upgrade(s,0,{kind:'perk',name:'Doing My Thing',move:'care'});
 assert.equal(overdrive(s),true);s.selectedMove='slay';assert.equal(overdrive(s),false);
});
test('Multiple weaknesses can be invoked, rewritten, removed and promoted on a locked theme',()=>{
 const s=sample(), t=s.themes[0];t.upgrades=5;
 const edit=(action,slot,text)=>upgrade(s,0,{kind:'weakness',action,slot,text});
 edit('add',0,'Proud');s.clickedTags=['theme0-weakness1','theme0-weakness'];
 assert.equal(selected(s).length,2);assert.throws(()=>edit('remove',0));s.clickedTags=[];
 edit('rewrite',1,'Afraid');edit('remove',0);assert.equal(t.weaknessTag,'Afraid');
 edit('remove',0);assert.equal(t.weaknessTag,'');edit('add',0,'Restless');assert.equal(t.weaknessTag,'Restless');
});
