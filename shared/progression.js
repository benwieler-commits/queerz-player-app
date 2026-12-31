import {marks,permanent} from './evolution.js';
// Creator Guide, pp. 40–89. These are short table reminders, not the full rules.
export const moves = {'strike-a-pose':'Strike a Pose', slay:'Slay','get-a-clue':'Get a Clue',
    'talk-it-out':'Talk It Out', care:'Care','be-vulnerable':'Be Vulnerable',resist:'Resist'};
const drive='Pick a move. Using this theme puts that move in Overdrive.';
export const books = {
 Signature:[
  ['Doing My Thing',drive,'move'],
  ['I Know Who I Am','The MC cannot burn your power tags here. You can still burn them voluntarily.'],
  ['Inspiring Queerz','Once per session, show off your Signature to inflict shattered-1 on present foes. Apply their Ignorance profiles.'],
  ['Signature Sanctuary','Name your refuge. Downtime there also clears one Shade here.','Place'],
  ['The Rainbow Mafia','Name a fan. Once per session, call on them for temporary uplifted-2.','Ally']],
 Approach:[
  ['Burning Out','Take Shade here to spare a Team Up tag or gain temporary burning-bright-2.'],
  ['Inner Space Healer','Care with this theme inside someone’s Inner Space removes at least one tier, even on a miss.'],
  ['Love The Limelight','On a Slay hit with this theme, you can hold their attention for free.'],
  ['Peak Performance',drive,'move'],
  ['What I Meant To Say Was','Once per session, raise a Talk It Out miss to a partial hit or a partial to 10+.']],
 'Fighting Style':[
  ['1 Vs. 100','On a Slay hit with this theme, take More Coverage once for free.'],
  ['Bombardier','Once per session, burn a tag here for a tier-3 status with the options of a 10+ Slay.'],
  ['Dramatic Sacrifice Leap','Resist for another. On 7–9 they take less and you take it all. On 10+ only you take less. Overdrive 12+ can spare both.'],
  ['Oh, She’s Nasty','Use this theme for Slay or Strike a Pose to put it in Overdrive.'],
  ['Well-Rehearsed Battle Stance','At battle start, burn a tag here for 3 Juice with the options of a 10+ Strike a Pose.']],
 Magic:[
  ['Can’t Break My Focus','Burn another unused Magic tag to ignore one hindering status for this roll.'],
  ['Jaw-Dropper','Ask if they anticipated your inventive magic. If they didn’t, they take temporary surprised-1.'],
  ['Intense Magic',drive,'move'],
  ['Love Is Versatile','For story tags made with Magic, raise minimum Juice by one and allow upgrades on a partial. Check Versatile on Strike a Pose.'],
  ['Snap For Your Life','Once per session, immediately spend 2 Juice or clear two status tiers or story tags as a 10+ hit.']],
 'Q-Gear':[
  ['Epic Super Weapon Block','Once a session, burn a gear tag for a 10+ instead of rolling Resist or Be Vulnerable.'],
  ['Made For It',drive,'move'],
  ['Overcharge','Once per session, turn an Ultra Mode partial into a full hit. Your gear takes the aftermath.'],
  ['Q-Gears, COMBINE!','Your gear can Team Up with you as a separate participant by burning its own tag.'],
  ['To Me!','Summon your gear once a session. Rebuild destroyed or corrupted gear once a series.']],
 Goal:[
  ['Getting Sh*t Done','Once per session, attending to this Goal in downtime also grants 3 preparation Juice for that Goal.'],
  ['One Track Mind',drive,'move'],
  ['The Next Step','In downtime, name your next step for ongoing driven-1 toward it. Mark Release when you finish.'],
  ['This Is Important','Once per session, improve a miss or partial one step when acting toward your Goal.'],
  ['With Me Or Against Me','When sides change, turn relevant relationship effects against an ex-ally or in favor of a new ally.']],
 Memory:[
  ['Firing All Synapses','When this Memory deeply motivates a move using its tags, put it in Overdrive.'],
  ['Flashback','Choose an emotion. Increase its tier before Resist when giving or receiving it. Gain Growth on first receiving it negatively each session.','Emotion'],
  ['Grow From This','When the MC invokes a Memory weakness, you may use it as a power tag for this roll and mark Release.'],
  ['I Never Forget A Face','At Heart-To-Heart, choose one NPC for a Hype or Drama tag. Keep one per NPC.'],
  ['The Moment That Shaped Me','Answer a Personality question for a new power tag in this Memory.','Power tag']],
 Occupation:[
  ['Buddy from Work','Introduce a character via Strike a Pose using this theme for one extra Juice and an ongoing tag.'],
  ['I Know What I’m Doing','Once a session, treat a miss using this theme as a partial hit.'],
  ['In the Zone',drive,'move'],
  ['Part of Who I Am','You can clear one Release here during any downtime.'],
  ['Working Overtime','In the spotlight, recover a tag here by taking Shade or Release on another theme.']],
 Personality:[
  ['Force of Personality','On a Team Up, adjust final Power and score by +1 for a good fit or −1 for a clash.'],
  ['I Am Who I Am','Recover a tag here during any downtime.'],
  ['Reading People','Once per session, use a free Clue to ask which social approach would help.'],
  ['That’s What I’m About',drive,'move'],
  ['This is Me Now!','At three Release, you may start a new emerging Personality instead of a Rainbow theme.']],
 Relationship:[
  ['Better Together Forever','Give this relationship downtime attention to clear one Release and mark Growth together.'],
  ['Good Talk','Name three moves. With or toward this person, these get Overdrive. Other moves first give temporary this-isn’t-working-1.','Three moves'],
  ['Helping Hand','Once per session, turn a miss into a partial when this person is relevant to the scene and move.'],
  ['The One Who Matters','Once a session, focus on this person to clear a status of tier 2 or lower.'],
  ['You Remind Me Of Them','Once a session, take a temporary tier-2 feeling toward someone who reminds you of this person.']],
 Stuff:[
  ['Five is Alive','Your object has a personality. Choose a Q-Gear improvement for it.','Gear'],
  ['Improvised Usage','Once per session, make an ongoing story tag for a related object.'],
  ['Reliable','Once per session, immediately recover one burnt tag here.'],
  ['You Can Borrow It','Once per scene, lend a power tag here to another player when the story allows it.'],
  ['Made For It',drive,'move']]
};
export const families = {rainbow:Object.keys(books).slice(0,5),anchor:Object.keys(books).slice(5)};
export function bookFor(theme) {
 const clean=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,'');
 return families[theme.type]?.find(b=>clean(b)===clean(theme.themeCategory));
}
export const perks=t=>Array.isArray(t?.perks)?t.perks:[];
export const protectedTheme=t=>perks(t).some(p=>p?.book==='Signature'&&p.name==='I Know Who I Am');
export const weaknessKey=(i,j)=>'theme'+i+'-weakness'+(j||'');
export function weaknesses(themes) {
 return themes.flatMap((t,i)=>[t?.weaknessTag,...(Array.isArray(t?.moreWeaknesses)?t.moreWeaknesses:[])]
   .flatMap((name,j)=>typeof name==='string'&&name.trim()&&!(j===0&&t.burntWeakness)?
   [{key:weaknessKey(i,j),i,j,name}]:[]));
}
export const selected=s=>weaknesses(s.themes).filter(w=>s.clickedTags.includes(w.key));
export function sameTags(a,b) {
 return Array.isArray(a)&&Array.isArray(b)&&a.length>0&&a.length===b.length&&
   a.every(t=>b.some(x=>t?.key===x?.key&&t?.name===x?.name))&&new Set(a.map(t=>t?.key)).size===a.length;
}
export function gain(t,n=1) {
 const total=(Number(t.growth)||0)+n;
 t.growth=total%3;
 const earned=Math.floor(total/3);
 t.upgrades=(Number(t.upgrades)||0)+earned;
 return earned;
}
export function activePerks(sheet) {
 return sheet.themes.flatMap((t,i)=>sheet.clickedTags.some(key=>key.startsWith('theme'+i+'-'))?
   perks(t).map(p=>({...p,theme:t.name||'Theme '+(i+1)})):[]);
}
export function driveSource(sheet) {
 if(permanent(sheet,sheet.selectedMove))return 'Permanent Overdrive';
 const p=activePerks(sheet).find(p=>(p.move&&p.move===sheet.selectedMove)||
   (p.name==='Oh, She’s Nasty'&&['slay','strike-a-pose'].includes(sheet.selectedMove)));
 return p?p.name+' · '+p.theme:'';
}
export function overdrive(sheet) {return !!driveSource(sheet);}
export const cleanName=v=>String(v??'').trim().replaceAll('<','‹').replaceAll('>','›').slice(0,100);
function requireValue(value,msg) {if(!value)throw new Error(msg);}
function power(t,value) {
 const name=cleanName(value);
 requireValue(name,'Write the new power tag.');
 requireValue(!t.powerTags.includes(name),'That power tag is already here.');
 let slot=t.unlockedTags;
 while(t.powerTags[slot])slot++;
 t.powerTags[slot]=name;
 t.burntPowerTags[slot]=false;
 t.unlockedTags=slot+1;
 return name;
}
export function upgrade(s,i,choice) {
 const t=s.themes[i];
 requireValue(t?.upgrades>0,'No upgrade available for this theme.');
 const name=cleanName(choice.text);
 let note;
 switch(choice.kind) {
  case 'power': note='New power · '+power(t,name);break;
  case 'weakness': {
    const list=[t.weaknessTag||'',...t.moreWeaknesses||[]],j=choice.slot;
    requireValue(!t.burntWeakness,'Recover the burnt weakness before editing it.');
    requireValue(!selected(s).some(w=>w.i===i),'Deselect this theme’s weaknesses before editing them.');
    requireValue(['add','rewrite','remove'].includes(choice.action),'Choose a change.');
    if(choice.action!=='add')requireValue(Number.isInteger(j)&&list[j],'Choose an existing weakness.');
    if(choice.action!=='remove')requireValue(name&&!list.includes(name),'Write a different weakness.');
    if(choice.action==='remove') {note='Removed · '+list[j]; list.splice(j,1);}
    if(choice.action==='rewrite'){note='Rewrote · '+list[j]+' → '+name;list[j]=name;}
    if(choice.action==='add'){note='New weakness · '+name;list.push(name);}
    [t.weaknessTag='',...t.moreWeaknesses]=list.filter(Boolean);
    break;
  }
  case 'perk': {
    const book=bookFor(t)||choice.book;
    requireValue(families[t.type]?.includes(book)||book==='Custom','Choose a matching themebook.');
    const entry=book==='Custom'?[name,cleanName(choice.effect)]:books[book].find(row=>row[0]===choice.name);
    requireValue(entry?.[0]&&entry[1],'Choose an improvement and describe any custom effect.');
    requireValue(!perks(t).some(p=>p.name.toLowerCase()===entry[0].toLowerCase()),'Already learned.');
    const p={book,name:entry[0],effect:entry[1]};
    let detail=entry[2];
    if(detail==='Gear'){
      const gear=books['Q-Gear'].find(row=>row[0]===choice.gear);
      requireValue(gear,'Choose a Q-Gear improvement.');
      p.gear=gear[0];p.effect=gear[0]+' · '+gear[1];detail=gear[2];
    }
    if(detail==='move'){requireValue(Object.hasOwn(moves,choice.move),'Choose a move.');p.move=choice.move;}
    else if(detail){
      requireValue(name,'Enter the detail for this improvement.');
      if(detail==='Power tag')power(t,name);
      p.detail=name;
    }
    t.perks=[...perks(t),p];
    note='Learned · '+p.name;break;
  }
  case 'reset': {
    const track=t.type==='rainbow'?'shade':'release';
    requireValue(t[track]>0,'There are no marks to clear.');
    t[track]=0;t.markNotes=[];note='Cleared '+track;break;
  }
  case 'evolution':
    marks(s,1);
    note='Marked Evolution';break;
  default: throw new Error('Choose one upgrade.');
 }
 t.upgrades--;
 t.lastUpgrade=note;
 return note;
}
