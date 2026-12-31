import test from 'node:test';
import assert from 'node:assert/strict';
import {driveSource, moves} from '../shared/progression.js';
import {slayBudget,slayPlan,triggered,driveText} from '../shared/move-rewards.js';
import {resolveJuice} from '../juice.js';
const roll=(total,inOverdrive=false)=>({move:'slay',power:2,total,inOverdrive});
test('Slay needs both a qualifying move and 12+ to award three repeatable picks',()=>{
 for(const [total,n] of [[6,0],[7,1],[9,1],[10,2],[11,2],[12,3],[15,3]]){
  assert.equal(slayBudget(roll(total,true)),n);
  assert.equal(slayBudget(roll(total)),Math.min(n,2));
 }
 assert.equal(slayBudget({...roll(12,true),guaranteedHit:true,total:7}),1);
 assert.equal(slayBudget({...roll(12,true),move:'care'}),0);
 assert.equal(slayPlan(roll(9,true),['power','power'],true),null);
 assert.equal(slayPlan(roll(10,true),['power','power']),null);
 assert.ok(slayPlan(roll(10),['safe','power']).complete);
 const home=slayPlan(roll(10),['power','power'],true);
 assert.equal(home.tier,4);assert.match(home.summary,/House rule/);
 const triple=slayPlan(roll(12,true),Array(3).fill('power'));
 assert.equal(triple.tier,5);assert.match(triple.summary,/More power ×3/);
 assert.equal(slayPlan(roll(12,true),Array(4).fill('power')),null);
 assert.ok(!slayPlan(roll(12,true),['safe','power']).complete);
 assert.equal(slayPlan({...roll(10),power:-3},['power','safe']).tier,2);
});
test('Eligible theme bonuses never consume a paid Slay choice',()=>{
 const r={...roll(7),slayFree:['coverage','focus']};
 const plan=slayPlan(r,['safe'],false,['coverage','focus']);
 assert.equal(plan.complete,true);assert.match(plan.summary,/No counterattack/);
 assert.equal(slayPlan(roll(7),['safe'],false,['coverage']),null);
 assert.equal(slayPlan(r,['safe'],false,['coverage','coverage']),null);
});
test('Each core move has its own 12+ text and the matching theme must participate',()=>{
 for(const move of Object.keys(moves)){
  const sheet={selectedMove:move,themes:[{name:'Lights',perks:[{name:'Doing My Thing',move}]},{}],clickedTags:['theme1-power0']};
  assert.equal(driveSource(sheet),'');
  sheet.clickedTags=['theme0-power1'];assert.match(driveSource(sheet),/Doing My Thing/);
  const r={...roll(12,true),move,driveSource:driveSource(sheet)};
  assert.ok(triggered(r));assert.match(driveText(r),/Overdrive 12\+/);
  assert.ok(driveText(r).length>56);
  assert.match(driveText({...r,total:11}),/below 12/);
  assert.equal(driveText({...r,guaranteedHit:true}),'');
  assert.equal(driveText({...r,inOverdrive:false}),'');
 }
 assert.equal(resolveJuice('strike-a-pose',12,1,{overdrive:true}).juiceGained,3);
 assert.equal(resolveJuice('strike-a-pose',11,1,{overdrive:true}).juiceGained,2);
 assert.equal(resolveJuice('slay',12,1,{overdrive:true}).juiceGained,0);
});
