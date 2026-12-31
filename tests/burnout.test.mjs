import test from 'node:test';
import assert from 'node:assert/strict';
import {burnChoices,applyBurnout,rolledSlots,usedOnRoll} from '../shared/burnout.js';
const sheet=()=>({
  themes:[0,1].map(()=>({powerTags:['Echo','Used','', 'Locked'], unlockedTags:3,
    burntPowerTags:[false,true,false,false],weaknessTag:'Afraid'})),
  clickedTags:['theme0-power0','theme1-power0','theme1-weakness'],
  storyTags:[{name:'Scene', mcCreated:true},{name:'One use',isTemporary:true,playerCreated:true},
    {name:'Ticket',playerCreated:true,isOngoing:true}],
  burntTags:[],lastRoll:{total:8,tags:['Echo']},juice:2,pendingJuice:1
});
test('One power slot burns, without changing the roll, Juice, weakness or duplicate name',()=>{
  const s=sheet();
  const before=structuredClone(s);
  const choices=burnChoices(s);
  assert.deepEqual(choices.map(t=>t.name),['Echo','Echo','Ticket']);
  assert.ok(applyBurnout(s,choices[1],'Mirrors crack'));
  assert.equal(s.themes[1].burntPowerTags[0],true);
  assert.deepEqual(s.themes[0],before.themes[0]);
  assert.deepEqual(s.clickedTags,['theme0-power0','theme1-weakness']);
  assert.deepEqual(s.lastRoll,before.lastRoll);
  assert.equal(s.juice,2);assert.equal(s.pendingJuice,1);
  assert.equal(applyBurnout(s,choices[1]),false);
  assert.equal(s.burntTags.length,1);
  assert.equal(s.burntTags[0].reason,'Mirrors crack');
  s.themes[1].burntPowerTags[0]=false;
  assert.deepEqual(burnChoices(s),choices);
});
test('Stale choices are rejected and burning an ongoing story tag removes only that tag',()=>{
  const s=sheet(), [first,,ticket]=burnChoices(s);
  s.themes[0].powerTags[0]='New';
  assert.equal(applyBurnout(s,first),false);
  assert.ok(applyBurnout(s,ticket));
  assert.deepEqual(s.storyTags.map(t=>t.name),['Scene','One use']);
  assert.deepEqual(s.burntTags,[]);
  assert.equal(applyBurnout(s,ticket),false);
});

test('Tag hints distinguish exact slots and account for temporary story tags leaving after a roll',()=>{
  const s=sheet();
  s.clickedTags=['theme1-power0'];
  s.storyTags[1].clicked=s.storyTags[2].clicked=true;
  const roll={tags:['Echo','Ticket'],burnSlots:rolledSlots(s)};
  s.storyTags.splice(1,1);
  assert.deepEqual(burnChoices(s).map(t=>usedOnRoll(t,roll)),[false,true,true]);
});
