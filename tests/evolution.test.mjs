import test from 'node:test';
import assert from 'node:assert/strict';
import {boundary,claim,mark,marks,normalize,points,publicJourney,replaceTheme,storeJourney} from '../shared/evolution.js';
import {driveSource,moves,upgrade} from '../shared/progression.js';
import {triggered} from '../shared/move-rewards.js';
const fresh=()=>({characterId:'aster',characterLocked:true,signatureThemeIndex:0,themeColor:'#5432ba',
 themes:['rainbow','rainbow','anchor','anchor'].map((type,i)=>({type,name:'Old '+i,locked:true,
 powerTags:['a','b','c','','',''],unlockedTags:3,weaknessTag:'lost',moreWeaknesses:[],
 burntPowerTags:[true,false,false],growth:2,shade:0,release:0})),
 burntTags:[{themeIndex:0},{themeIndex:1}],selectedMove:'slay',clickedTags:['theme0-power2'],
 tagCombos:[{id:1,tags:[{themeIndex:0},{themeIndex:2}]},{id:2,tags:[{themeIndex:1},{themeIndex:3}]}]});
const newTheme={name:'Garden',powers:['Grow','Bloom','Climb'],weaknessTag:'Thorns',category:'Custom',quote:'Rooted',reason:'Private choice'};
function fill(t){for(let i=0;i<3;i++)mark(t,'Secret '+i);}
test('Locked Shade can be undone, postponed and reopened. An incomplete replacement never touches the sheet',()=>{
 const s=fresh(),t=s.themes[0];fill(t);mark(t,'',true);
 assert.equal(t.shade,2);assert.equal(t.markNotes.length,2);mark(t,'last');
 const before=structuredClone(s);
 assert.throws(()=>replaceTheme(s,0,{...newTheme,quote:' '}));
 assert.deepEqual(s,before);assert.throws(()=>mark(t,'another'));
 replaceTheme(s,0,newTheme);
 assert.equal(t,s.themes[0]);assert.equal(t.type,'anchor');assert.equal(t.unlockedTags,1);
 assert.equal(t.locked,true);assert.deepEqual(t.powerTags,['Grow','','','','','']);
 assert.equal(t.growth,0);assert.equal(s.signatureThemeIndex,1);
 assert.deepEqual(s.burntTags,[{themeIndex:1}]);assert.deepEqual(s.tagCombos.map(c=>c.id),[2]);
 assert.equal(s.journey[0].theme.burntPowerTags[0],true);assert.equal(s.journey[0].combos.length,1);
 assert.equal(s.evolution,1);assert.throws(()=>replaceTheme(s,0,newTheme));
 assert.doesNotMatch(JSON.stringify(publicJourney(s)),/Private|Secret|Thorns|Rooted/);
});
test('Release counts only filled extra tags and learned improvements. Excess marks carry to the next Moment',()=>{
 const s=fresh(),t=s.themes[2];s.evolution=4;
 t.powerTags[3]='d';t.moreWeaknesses=['two'];t.perks=[{name:'Ability'}];t.upgrades=2;
 fill(t);assert.equal(points(t),4);
 replaceTheme(s,2,newTheme);
 assert.equal(t.type,'rainbow');assert.equal(s.momentsReady,1);assert.equal(s.evolution,3);
 assert.equal(t.emerging,true);assert.equal(t.upgrades,0);assert.equal(t.release,0);
 const copy=JSON.parse(JSON.stringify(s));normalize(copy);normalize(copy);
 assert.equal(copy.momentsReady,1);assert.equal(copy.journey[0].theme.upgrades,2);
});
test('V9 imported points bank once. Growth upgrades and clear-track actions use the same progression',()=>{
 const s=fresh();s.evolution=14;normalize(s);normalize(s);
 assert.equal(s.evolution,4);assert.equal(s.momentsReady,2);
 const t=s.themes[0];t.upgrades=2;mark(t,'why');
 upgrade(s,0,{kind:'reset'});assert.deepEqual(t.markNotes,[]);
 upgrade(s,0,{kind:'evolution'});assert.equal(s.evolution,0);assert.equal(s.momentsReady,3);
});
test('A last theme becomes an empty stable slot. A return never awards Evolution twice',()=>{
 for(const [i,j,kind] of [[0,1,'Basic'],[2,3,'Icon']]){
  const s=fresh();s.themes[j].type=s.themes[i].type==='anchor'?'rainbow':'anchor';
  fill(s.themes[i]);assert.equal(boundary(s,i),kind);
  replaceTheme(s,i,{});assert.equal(s.themes[i].crossing,kind);assert.equal(s.themes.length,4);
  assert.equal(s.themes[i].unlockedTags,0);assert.equal(s.evolution,1);
  if(kind==='Basic')assert.equal(s.signatureThemeIndex,-1);
  assert.throws(()=>mark(s.themes[i],''));
  replaceTheme(s,i,newTheme);assert.equal(s.themes[i].unlockedTags,3);
  assert.equal(s.evolution,1);assert.equal(s.signatureThemeIndex,0);
 }
});
test('Permanent Overdrive works without a tag, needs 12+, and is limited to three different moves',()=>{
 const s=fresh();s.clickedTags=[];marks(s,20);
 const pick=move=>claim(s,{kind:'drive',move},moves);
 pick('slay');assert.equal(driveSource(s),'Permanent Overdrive');assert.throws(()=>pick('slay'));
 pick('resist');pick('care');assert.throws(()=>pick('talk-it-out'));assert.equal(s.momentsReady,1);
 s.selectedMove='resist';
 for(const total of [11,12])assert.equal(triggered({total,inOverdrive:!!driveSource(s)}),total===12);
 s.selectedMove='talk-it-out';assert.equal(driveSource(s),'');
});
test('A broad tag is playable once, makeover transfers upgrades and consumes no extra marks',()=>{
 const s=fresh();marks(s,16);
 const f={kind:'broad',slot:0,detail:'All the light'};
 claim(s,f,moves);assert.equal(s.themes[0].powerTags[3],f.detail);assert.throws(()=>claim(s,f,moves));
 const m={kind:'makeover',color:'#111111',rebuild:[{slot:0,form:newTheme},{slot:2,form:{}}]};
 const before=structuredClone(s);assert.throws(()=>claim(s,m,moves));assert.deepEqual(s,before);
 m.rebuild.pop();claim(s,m,moves);assert.equal(s.themes[0].upgrades,1);
 assert.equal(s.evolution,1);assert.equal(s.momentsReady,1);assert.equal(s.themeColor,m.color);
});
test('Narrative rewards cost one Moment and keep the decision private',()=>{
 for(const kind of ['awaken','mecha','sidekick','space','merge','house']){
  const s=fresh();marks(s,10);assert.throws(()=>claim(s,{kind},moves));
  claim(s,{kind,detail:'Private outcome'},moves);
  assert.doesNotMatch(JSON.stringify(publicJourney(s)),/Private/);
  assert.throws(()=>claim(s,{kind,detail:'Again'},moves));assert.equal(s.momentsReady,1);
 }
});
test('Autosaves target one saved hero and leave unrelated edits and other characters alone',()=>{
 const s=fresh(),other={...fresh(),characterId:'second'};
 let value=JSON.stringify([s,other]);
 const store={getItem:()=>value,setItem:(_,v)=>{value=v;}};
 s.themes[1].name='unsaved';fill(s.themes[0]);storeJourney(store,s,[0],true);
 assert.equal(JSON.parse(value)[0].themes[0].shade,3);
 replaceTheme(s,0,newTheme);storeJourney(store,s,[0],false);
 const [a,b]=JSON.parse(value);assert.equal(a.themes[0].name,'Garden');assert.equal(a.themes[1].name,'Old 1');
 assert.equal(a.journey.length,1);assert.deepEqual(b,other);
});
