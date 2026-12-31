// A private, in-memory history for one connected sheet. Only summaries leave the browser.
const labels={
    juice:'Juice',pendingJuice:'Juice boost',clues:'Clues',themes:'Themes',storyTags:'Story tags',
    currentStatuses:'Statuses',burntTags:'Burnt tags',tagCombos:'Combos',evolution:'Evolution',
    journey:'Journey',moments:'Moments',momentsReady:'Moments',retired:'Retired themes',
    signatureThemeIndex:'Signature theme',restLog:'Downtime',characterLocked:'Character lock'
};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const effects=['storyTags','currentStatuses'];
function snapshot(s){
    const data=Object.fromEntries(Object.keys(labels).map(k=>[k,s[k]]));
    for(const k of effects)data[k]=(s[k]||[]).filter(v=>!v.mcCreated).map(({clicked,excluded,...v})=>{
        if(k==='storyTags')v.modifier=0;
        return v;
    });
    return structuredClone(data);
}
function changes(before,after){
    const diff=[];
    for(const k of Object.keys(labels)){
        if(same(before[k],after[k]))continue;
        if(k==='themes'){
            after[k].forEach((theme,i)=>{
                const old=before[k][i];
                for(const field of new Set([...Object.keys(theme),...Object.keys(old)])){
                    if(!same(old[field],theme[field]))diff.push({k,i,field,from:old[field],to:theme[field]});
                }
            });
        }else diff.push({k,from:before[k],to:after[k]});
    }
    return diff;
}
function describe({k,i,field,from,to}){
    const name=k==='themes'?'Theme '+(i+1)+' '+field.replace(/[A-Z]/g,x=>' '+x.toLowerCase()):labels[k];
    if(['boolean','number'].includes(typeof from)&&typeof to===typeof from)return name+' '+from+' → '+to;
    if(effects.includes(k)){
        const item=to.find((v,j)=>!same(v,from[j]))||from.find((v,j)=>!same(v,to[j]));
        return name+' · '+(item?.name||'edited');
    }
    return name;
}
function patch(sheet,diff,saved=false){
    const data=snapshot(sheet);
    for(const {k,i,field,from,to} of diff){
        const target=k==='themes'?sheet.themes[i]:sheet;
        const key=field||k;
        if(saved&&!same(k==='themes'?target[key]:data[k],to))continue;
        if(effects.includes(k))target[key]=[...structuredClone(from),...(sheet[k]||[]).filter(v=>v.mcCreated)];
        else if(from===undefined)delete target[key];
        else target[key]=structuredClone(from);
    }
}
export function corrections(){
    let table,hero,last,stack=[],receipt;
    function reset(t,s){
        table=t;hero=s.characterId;stack=[];receipt=undefined;
        last=t?snapshot(s):null;
    }
    function observe(t,s){
        if(!t||!s.characterId||t!==table||s.characterId!==hero){reset(t,s);return;}
        const current=snapshot(s),diff=changes(last,current);
        if(!diff.length)return;
        const rest=current.restLog?.at(-1);
        const entry=rest?.key!==last.restLog?.at(-1)?.key?rest:null;
        last=current;
        // Care can change a second player. Never rewind just one side.
        if(entry?.summary==='Care received'){stack=[];return;}
        const label=Array.from(new Set(diff.map(describe))).join(', ').slice(0,190);
        stack.push({diff,key:crypto.randomUUID(),label,rest:entry?.key});
        if(stack.length>8)stack.shift();
    }
    function status(t,s){
        observe(t,s);
        const top=stack.at(-1);
        return {correction:top?{key:top.key,label:top.label,rest:top.rest}:null,correctionReceipt:receipt};
    }
    function apply(t,s,q,storage){
        if(!t||q?.state!=='issued'||q.uid!==t.uid||q.characterId!==s.characterId||receipt?.id===q.id)return;
        const top=stack.at(-1);
        receipt={id:q.id,state:'stale'};
        if(t!==table||hero!==s.characterId||top?.key!==q.key||!same(last,snapshot(s)))return 'Sheet changed. Ask the MC to review it again.';
        patch(s,top.diff);
        stack.pop();
        last=snapshot(s);
        receipt.state='applied';
        let saved=false;
        try{
            const key='queerz-player-sheets-v1',rows=JSON.parse(storage.getItem(key)||'[]');
            const row=rows.find(v=>v.characterId===hero);
            if(row?.themes){
                patch(row,top.diff,true);
                storage.setItem(key,JSON.stringify(rows));saved=true;
            }
        }catch{}
        return 'MC undid '+top.label+(saved?'':' · Save your corrected sheet.');
    }
    return {reset,observe,status,apply};
}
export const historyForSeat=corrections();
