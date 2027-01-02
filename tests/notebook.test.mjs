import test from 'node:test';
import assert from 'node:assert/strict';
import {changeForm, outbound, queueQuestion, deliveryState} from '../shared/notebook.js';

test('Retries preserve the request ID and never transmit local answers or other questions', () => {
    const table = {};
    const entry = {question:'Who?',answer:'My own theory'};
    const sheet = {characterId:'a',clueJournal:[entry,{question:'A private question'}]};
    assert.equal(queueQuestion(table,sheet,entry),true);
    const first = outbound(table,sheet);
    assert.equal(first.questions.length,1);
    assert.deepEqual(first.questions[0],{id:entry.id,hero:'a',question:'Who?',time:first.questions[0].time});
    entry.answer = 'Updated';
    assert.deepEqual(outbound(table,sheet),first);
    assert.equal(deliveryState(table,entry),'Awaiting delivery');
    assert.equal(deliveryState({},entry),'Previously submitted');
});

test('Queued leads and transformation announcements stay with one table and hero', () => {
    const table = {};
    const sheet = {characterId:'a',qPhrase:'Shine!',clueJournal:[{question:'Why?'}]};
    queueQuestion(table,sheet,sheet.clueJournal[0]);
    changeForm(table,sheet,true);
    assert.equal(outbound(table,sheet).formEvent.phrase,'Shine!');
    assert.deepEqual(outbound({},sheet),{questions:[],formEvent:null});
    assert.deepEqual(outbound(table,{...sheet,characterId:'b'}),{questions:[],formEvent:null});
});
