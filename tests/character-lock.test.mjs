import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderLockAction,renderThemeLock,saveLockState,setCharacterLock} from '../character-lock.js';

const hero = () => ({
    characterId:'robin', characterLocked:true, downtimeUnlocked:false, juice:4,
    themes:Array.from({length:4},()=>({locked:true, growth:2, release:1, unlockedTags:4,
      powerTags:['Song','Glow','Wind','Sky'], burntPowerTags:[false,true,false,false]}))
});

test('A previously saved locked sheet offers Unlock, then Lock, without changing play data',()=>{
    const sheet=hero(), original=structuredClone(sheet), button={};
    renderLockAction(button,sheet);
    assert.match(button.textContent,/Unlock Character/);
    setCharacterLock(sheet,false);
    renderLockAction(button,sheet);
    assert.match(button.textContent,/Lock Character/);
    assert.ok(sheet.themes.every(t=>!t.locked));
    setCharacterLock(sheet,true);
    assert.deepEqual(sheet,original);
});

test('Toggling persists only lock flags for the current saved character',()=>{
    const sheet=hero(), other={...hero(),characterId:'second'};
    let raw=JSON.stringify([other,sheet]);
    const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value}};
    sheet.themes[0].powerTags[0]='unsaved change';
    setCharacterLock(sheet,false);
    assert.equal(saveLockState(sheet,storage),true);
    const expected=hero();
    setCharacterLock(expected,false);
    assert.deepEqual(JSON.parse(raw),[other,expected]);
    assert.equal(saveLockState({...sheet,characterId:'new'},storage),false);
    setCharacterLock(sheet,true);
    saveLockState(sheet,storage);
    assert.deepEqual(JSON.parse(raw),[other,hero()]);
});

test('The edit lock leaves active power tags usable and unearned slots disabled',()=>{
    const fields=[{disabled:false},{disabled:true}], type={};
    const card={querySelectorAll:()=>fields,querySelector:()=>type,classList:{toggle(){}}};
    for(const locked of [true,false,true]){
        renderThemeLock(card,{locked});
        assert.equal(type.disabled,locked);
        assert.deepEqual(fields,[{disabled:false,readOnly:locked},{disabled:true,readOnly:locked}]);
    }
});
