import test from 'node:test';
import assert from 'node:assert/strict';
import {choiceFor,settleChoice,choiceList,taskQueue} from '../shared/actions.js';
import {playerRows} from '../action-centre.js';
const roll=(move,total=8)=>({characterId:'hero',move,total});
const player=opts=>playerRows({sheet:{},active:true,moveName:x=>x,awards:[],...opts});
test('Resist and ordinary move selection are independent',()=>{
 const opts={spotlight:'Nova',self:true,request:{move:'care'},reaction:{roll:roll('resist'),dice:'2 + 5',status:'Waiting for MC'}};
 const rows=player(opts);
 assert.deepEqual(rows.map(r=>r.key),['request','reaction','spotlight']);
 assert.equal(rows[0].cta,'Select move');
 assert.equal(player({...opts,sheet:{selectedMove:'care'}})[0].cta,'Go to dice');
 assert.equal(player({...opts,reaction:{retry:true}})[0].cta,'Resend same roll');
 assert.equal(player({...opts,reaction:{confirmed:true}})[1].key,'spotlight');
});
test('Only active, unresolved choices for the current character reach the table',()=>{
 const lastRoll=roll('slay'),r={...roll('resist',12),inOverdrive:true};
 const sheet={lastRoll,lastRollResult:{},characterId:'hero'};
 assert.deepEqual(choiceList(sheet,r),['slay','defense']);
 lastRoll.resolution='Done';assert.deepEqual(choiceList(sheet,r),['defense']);
 settleChoice(r);assert.deepEqual(choiceList(sheet,r),[]);
 assert.deepEqual(choiceList({...sheet,lastRoll:roll('care'),characterId:'next'},r),[]);
 assert.deepEqual(choiceList({...sheet,lastRoll:roll('care'),lastRollResult:null},r),[]);
});
test('A partial success shows the move-specific choice and never grants another roll or Juice',()=>{
 for(const [move,key] of Object.entries({'get-a-clue':'clue','talk-it-out':'talk','be-vulnerable':'vulnerable',care:'care',slay:'slay'})){
    const r=roll(move);
    assert.equal(choiceFor(r),key);assert.equal(choiceFor(roll(move,6)),'');
    settleChoice(r);assert.equal(choiceFor(r),'');
 }
 const lastRoll={...roll('strike-a-pose'),juiceGained:2};
 const sheet={lastRoll,lastRollResult:{},juice:2};
 for(let i=0;i<3;i++)assert.equal(player({sheet})[0].key,'pose');
 assert.equal(sheet.juice,2);
 assert.equal(choiceFor({...roll('be-vulnerable'),guaranteedHit:true}),'');
 assert.equal(choiceFor(roll('get-a-clue',11)),'');
});
test('Queue distinguishes MC rulings, replies, individual choices, care and stale prompts',()=>{
 const players=[{sessionId:'a',characterId:'a1',pendingChoices:['slay'],weaknessRequest:{id:'w',tags:['risk']}},{sessionId:'b',characterId:'b1'}];
 const prompts={reaction_a:{state:'pending',id:'r',characterId:'a1',tier:3,status:'shaken'},action_a:{state:'pending',id:'m',characterId:'a1',move:'care'},action_b:{state:'pending',id:'old',characterId:'b0',move:'care'}};
 const round={open:true,entries:{a:{characterId:'a1',state:'done'},b:{characterId:'b1',state:'waiting'}}};
 const rows=taskQueue({players,prompts,round,label:p=>p.sessionId,replies:new Map([['r',{roll:{total:9}}]]),moveName:m=>m});
 assert.deepEqual(rows.map(r=>r.action),['review','weakness','rest','review','choice']);
 assert.deepEqual(rows.map(r=>r.ready),[true,true,true,false,false]);
 assert.equal(rows[0].id,'r');assert.equal(rows[3].id,'m');
});
test('Awards and downtime have clear next steps and leave no prompts on disconnect',()=>{
 const opts={round:{open:true},awards:[{label:'Backstage pass',story:true}],spotlight:'Nova',self:true};
 assert.deepEqual(player(opts).map(r=>r.key),['rest','tags','spotlight']);
 assert.match(player(opts)[1].detail,/\+1/);
 assert.deepEqual(player({...opts,active:null}).map(r=>r.key),['table']);
});
test('The free Overdrive question is available until recorded, and ordinary Clues are never re-awarded',()=>{
 const r={...roll('get-a-clue',12),inOverdrive:true};
 assert.equal(choiceFor(r),'question');
 r.resolution='Direct answer earned';assert.equal(choiceFor(r),'');
 assert.equal(choiceFor(roll('get-a-clue',12)),'');
});
