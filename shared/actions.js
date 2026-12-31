import {triggered} from './move-rewards.js';

// Only send the categories of unfinished choices. Drafts, private notes and
// unconfirmed effects stay on the character sheet.
export const choiceLabels={
    slay:'Choose Slay upgrades', pose:'Review Strike a Pose Juice', talk:'Choose a Talk It Out outcome',
    care:'Choose Care effects', clue:'Choose a Get a Clue complication', question:'Ask your free Overdrive question', vulnerable:'Resolve a complication with the MC',
    drive:'Choose an Overdrive effect', defense:'Choose a Resist Overdrive effect'
};
const settled=new WeakSet();
export function settleChoice(roll){if(roll)settled.add(roll);}
export function choiceFor(roll){
    if(!roll||roll.resolution||settled.has(roll)||!(roll.total>=7))return '';
    const partial=roll.total<10;
    if(roll.move==='slay')return 'slay';
    if(roll.move==='strike-a-pose')return roll.juiceGained?'pose':'';
    if(roll.move==='get-a-clue')return triggered(roll)?'question':partial?'clue':'';
    if(triggered(roll))return roll.move==='resist'?'defense':'drive';
    if(roll.move==='care')return 'care';
    if(roll.move==='talk-it-out')return 'talk';
    if(roll.move==='be-vulnerable'&&partial&&!roll.guaranteedHit)return 'vulnerable';
    return '';
}
export function choiceList(sheet,reaction){
    return [sheet.lastRollResult&&sheet.lastRoll,reaction].filter(r=>r&&r.characterId===sheet.characterId)
        .map(choiceFor).filter(Boolean);
}
export function taskQueue({players,prompts,replies,round,moveName,label}){
    const rows=[];
    for(const p of players){
        const uid=p.sessionId;
        if(!uid||!p.characterId)continue;
        const add=(action,title,detail,ready=false,extra={})=>rows.push({uid,hero:p.characterId,action,title:label(p)+' · '+title,detail,ready,...extra});
        for(const kind of ['reaction','action']){
            const q=prompts[kind+'_'+uid];
            if(q?.state!=='pending'||q.characterId!==p.characterId)continue;
            const roll=replies.get(q.id)?.roll,auto=kind==='reaction';
            const desc=auto?'Resist · '+q.status+'-'+q.tier:moveName(q.move);
            add('review',desc,roll?'Rolled '+roll.total+' · '+(auto?'Confirm the result':'Review the roll'):
                (auto?'Waiting for automatic roll':'Waiting for player to roll'),!!roll,{id:q.id});
        }
        const weak=prompts['weakness_'+uid];
        if(p.weaknessRequest?.id&&Array.isArray(p.weaknessRequest.tags)&&weak?.request!==p.weaknessRequest.id)
            add('weakness','Weakness request','Review before the player rolls',true);
        const e=round?.entries?.[uid];
        if(round?.open&&(!e||e.characterId===p.characterId)&&e?.state!=='done')
            add('rest','Downtime',e?.state==='waiting'?'Review care':e?'Syncing choice':'Choosing an activity',e?.state==='waiting');
        for(const key of p.pendingChoices||[]){
            if(typeof key==='string'&&Object.hasOwn(choiceLabels,key))add('choice',choiceLabels[key],'Waiting for player');
        }
        for(const kind of ['burnout','undo']){
            const q=prompts[kind+'_'+uid];
            if(q?.characterId===p.characterId&&q.state==='issued')add('sync',kind==='undo'?'Undo':'Burn','Waiting for sheet');
        }
    }
    return rows.sort((a,b)=>Number(b.ready)-Number(a.ready));
}
export function node(tag,cls,text){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
}
export function action(text,onclick,cls=''){
    const b=node('button','qa-button '+cls,text);
    b.type='button';b.onclick=onclick;return b;
}
export function panel(id,title,eyebrow){
    const dialog=node('dialog','qa-panel');dialog.id=id;
    const header=node('header','qa-heading'),intro=node('div');
    const h=node('h2','',title);h.id=id+'Title';
    dialog.setAttribute('aria-labelledby',h.id);
    intro.append(node('small','qa-kicker',eyebrow),h);
    header.append(intro,action('Close',()=>dialog.close(),'quiet'));
    const body=node('div','qa-body');
    dialog.append(header,body);document.body.append(dialog);
    dialog.addEventListener('click',event=>{
        if(event.target!==dialog)return;
        const r=dialog.getBoundingClientRect();
        if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
    });
    return {dialog,body};
}
