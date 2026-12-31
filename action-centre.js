import {action,node,panel,choiceFor,choiceLabels} from './shared/actions.js';

const guide={
    slay:'Choose your upgrades. Tell the MC how you use them.',
    pose:'Spend your earned Juice or keep it for later.',
    care:'Choose which effects to clear. A partial success also brings a side effect.',
    talk:'Pick an outcome. On a partial success, discuss the cost with the MC.',
    question:'Ask your main question for free. Follow-up questions cost Clues.',
    clue:'You already have your Clues. Agree on a complication with the MC.',
    vulnerable:'Review the complication with the MC before applying it.',
    drive:'Choose the benefit of your Overdrive roll on your sheet.',
    defense:'Choose reflection or an ongoing defense. Your regular move stays available.'
};
const get=id=>document.getElementById(id);
export function playerRows({sheet,active,request,spotlight,self,round,reaction,weakness,awards,scene,moveName}){
    const rows=[];
    const add=(key,title,detail,cta,priority)=>rows.push({key,title,detail,cta,priority});
    if(active&&reaction){
        const decision=choiceFor(reaction.roll);
        const title=reaction.retry?'Resend your Resist result':decision?choiceLabels.defense:
            reaction.confirmed?'Resist confirmed':'Automatic Resist';
        add('reaction',title,[reaction.dice,reaction.status,decision?guide.defense:''].filter(Boolean).join(' '),
            reaction.retry?'Resend same roll':decision?'Choose effect':'View result',reaction.retry||decision?0:reaction.confirmed?7:3);
    }
    const roll=sheet.lastRollResult&&sheet.lastRoll;
    const choice=choiceFor(roll);
    if(choice)add(choice,choiceLabels[choice],moveName(roll.move)+' · '+roll.total+' · '+
        (roll.guaranteedHit?'Guaranteed hit':roll.total<10?'Partial success':'Success')+'. '+guide[choice],'Review choice',1);
    if(active&&weakness)add('weakness',weakness.waiting?'Waiting for a weakness ruling':'Weakness ruling',
        weakness.detail,'Review roll',weakness.waiting?4:2);
    if(active&&request){
        const selected=sheet.selectedMove===request.move;
        add('request',moveName(request.move)+' requested',[request.context,selected?
            'Move selected. Check your tags and Power before rolling.':'Select the move, then choose the tags that matter.'].filter(Boolean).join(' · '),
            selected?'Go to dice':'Select move',weakness?.waiting?5:2);
    }
    if(active&&round?.open){
        const e=round.entry;
        add('rest',!e?'Choose a downtime activity':e.state==='waiting'?'Care awaits the MC':e.state==='done'?'Downtime complete':'Applying downtime',
            round.summary,!e?'Choose activity':'View choice',!e?2:e.state==='done'?8:5);
    }
    if(active&&awards.length){
        const story=awards.some(v=>v.story);
        add('tags',awards.length===1?'Received · '+awards[0].label:awards.length+' new tags & statuses',
            awards.map(v=>v.label).join(' · ')+(story?'. Choose +1 when a story tag helps, or −1 when it hinders.':'')+
            (awards.some(v=>!v.story)?' Status tiers affect Power when relevant.':''),
            'Review tags',4);
    }
    if(active&&spotlight)add('spotlight',self?'You’re in the spotlight':spotlight+' has the spotlight',
        self?'Tell the table what you do. Choose a move when the outcome is uncertain.':'Follow the scene. Resist still rolls automatically for you.',
        self?'See moves':'View scene',self?5:9);
    if(roll&&!choice)add('result',moveName(roll.move)+' · '+roll.total,roll.resolution||(
        roll.guaranteedHit?'Guaranteed hit. Describe the effect with your MC.':
        roll.total<7?'Miss. The MC describes what changes.':roll.total<10?'Partial success. Agree on the cost with your MC.':'Success. Describe what changes.'),'View roll',6);
    if(active&&scene)add('scene','Scene update',scene,'View scene',8);
    if(!active)add('table','Join your table','Enter your MC’s table code, or keep playing on this sheet.','Table code',9);
    if(!rows.length)add('moves','Ready for the next move','Follow the scene. Requests and awards will appear here.','See moves',10);
    return rows.sort((a,b)=>a.priority-b.priority);
}

export function setupCentre(api){
    const {dialog,body}=panel('playerCentre','Action Centre','PLAYER  /  LIVE TABLE');
    const dock=node('nav','qa-dock');
    dock.setAttribute('aria-label','Player actions');
    const launch=action('',()=>{dialog.showModal();refresh();body.scrollTop=0;},'qa-open');
    launch.setAttribute('aria-haspopup','dialog');
    const title=node('small','qa-kicker','Action Centre'),headline=node('strong');
    launch.append(title,headline);
    const go=action('',()=>run(rows[0].key),'primary');
    const alert=node('span','qa-live');alert.setAttribute('role','status');
    dock.append(document.querySelector('.table-jump'),launch,go,alert);
    document.body.append(dock);
    let rows=[],prior='',identity='',awards=[],known=new Set(),scheduled=false;
    function visit(el){
        if(!el)return;
        if(el.tabIndex<0)el.tabIndex=-1;
        el.focus({preventScroll:true});
        el.scrollIntoView({block:'center'});
    }
    function run(key){
        if(dialog.open)dialog.close();
        const state=api.state();
        const current=rows.find(r=>r.key===key);
        if(!current)return;
        if(key==='request'){
            if(!state.request)return;
            if(state.sheet.selectedMove===state.request.move)visit(get('rollBtn'));
            else get('prepareMove').click();
        }else if(key==='reaction'){
            if(state.reaction?.retry)get('retryReflex').click();
            else visit(get('reflexResult'));
        }else if(key==='tags'){
            visit(get(awards.some(t=>t.story)?'storyTagList':'statusList'));awards=[];refresh();
        }else if(key==='rest')get('restOpen').click();
        else if(key==='weakness')visit(get('weakStatus'));
        else if(key==='table')visit(get('tableInput'));
        else if(key==='moves'||key==='spotlight'&&state.self)visit(document.querySelector('.move-icons'));
        else if(key==='scene'||key==='spotlight')visit(get('sceneInfo'));
        else if(key==='result'||key==='vulnerable')visit(get('rollResult'));
        else if(key==='drive'||key==='defense')visit(get(key==='drive'?'moveReward':'reflexReward'));
        else api.resume(key);
    }
    function refresh(){
        const state=api.state(),s=state.sheet;
        const who=JSON.stringify([state.active?.code,state.active?.uid,s.characterId]);
        if(who!==identity){identity=who;known=new Set();awards=[];if(dialog.open)dialog.close();}
        const current=[...s.storyTags.filter(t=>t.mcCreated).map(t=>({story:true,label:t.name})),
            ...s.currentStatuses.filter(t=>t.mcCreated).map(t=>({story:false,label:t.name+' '+(t.modifier>0?'+':'')+t.modifier}))];
        const id=v=>JSON.stringify(v);
        const now=new Set(current.map(id));
        awards=awards.filter(v=>now.has(id(v))).concat(current.filter(v=>!known.has(id(v))));
        known=now;
        rows=playerRows({...state,awards});
        const sig=JSON.stringify(rows);
        if(prior===sig)return;
        prior=sig;
        const focused=dialog.open&&body.contains(document.activeElement)?document.activeElement.dataset.task:null;
        const main=rows[0];
        title.textContent='Action Centre · '+rows.length;
        headline.textContent=main.title;launch.title=main.title+' — '+main.detail;
        go.textContent=main.cta;
        alert.textContent=main.title;
        body.replaceChildren();
        for(const r of rows){
            const row=node('article','qa-row'),copy=node('div');
            copy.append(node('strong','',r.title),node('p','',r.detail));
            const button=action(r.cta,()=>run(r.key),r===main?'primary':'');
            button.dataset.task=r.key;row.append(copy,button);
            body.append(row);
        }
        if(focused){
            const next=Array.from(body.querySelectorAll('button')).find(b=>b.dataset.task===focused);
            (next||dialog.querySelector('button')).focus({preventScroll:true});
        }
    }
    function schedule(){
        if(scheduled)return;
        scheduled=true;
        queueMicrotask(()=>{scheduled=false;refresh();});
    }
    const observer=new MutationObserver(schedule);
    for(const id of ['requestedMove','reflexResult','weakStatus','rollResult','moveReward','restStatus','storyTagList','statusList','tableConnected']){
        const item=get(id);if(item)observer.observe(item,{attributes:true,childList:true,characterData:true,subtree:true});
    }
    refresh();return schedule;
}
