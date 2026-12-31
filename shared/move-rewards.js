// Player's Guide, pp. 29–39. Eligibility and reaching 12 are separate conditions.
export const rewards = {
  slay:'Choose three upgrades. You can spend more than one pick on the same upgrade.',
  'strike-a-pose':'Gain at least 3 Juice. Prolong makes an effect permanent, Scale reaches any size, and Flashy draws citywide attention.',
  'get-a-clue':'Get a direct answer to your main question for free. Keep your Clues for follow-ups.',
  care:'Clear Power + 2 tiers or tags, or apply normal Power across a large group or area.',
  'talk-it-out':'You find a solution together. Both sides take a tier-2 relationship status. A Justice Knight lets you into their Inner Space.',
  'be-vulnerable':'You succeed. Take a positive tier-2 status or two story tags.',
  resist:'Reflect the incoming status at its original tier or take an ongoing tier-1 defense.'
};
export function triggered(roll) {
  return !!roll && !roll.guaranteedHit && (roll.inOverdrive===true || roll.overdrive===true) && roll.total>=12;
}
export function driveText(roll) {
  if(!roll || roll.guaranteedHit || (!roll.inOverdrive&&!roll.overdrive))return '';
  const from=roll.driveSource?' · '+roll.driveSource:'';
  return triggered(roll)?'Overdrive 12+'+from+' — '+(rewards[roll.move]||''):
    'Overdrive ready'+from+' · Total '+roll.total+' is below 12. Resolve normally.';
}
export const upgrades=[
 ['power','More power','Add one tier to the status.'],
 ['coverage','More coverage','Include a small group.'],
 ['safe','Killing it!','Prevent a counterattack or a demand for concessions.'],
 ['take','Take something','Remove or gain a relevant story tag.'],
 ['focus','Keep their focus','Hold their attention on you.'],
 ['recover','Make a comeback','Reduce a negative status on yourself by one tier.']
];
export function slayBudget(roll) {
  if(roll?.move!=='slay'||!(roll.total>=7))return 0;
  return triggered(roll)?3:roll.total>=10?2:1;
}
export function slayPlan(roll,picks,house=false,free=[]) {
  const max=slayBudget(roll), repeat=max===3||(max===2&&house===true);
  if(!max||!Array.isArray(picks)||picks.length>max||(!repeat&&new Set(picks).size!==picks.length)||
     !Array.isArray(free)||new Set(free).size!==free.length||
     free.some(k=>!['coverage','focus'].includes(k)||!roll.slayFree?.includes(k))||
     picks.some(k=>!upgrades.some(([key])=>key===k)))return null;
  const count=k=>picks.filter(p=>p===k).length;
  const tier=Math.max(1,Number(roll.power)||0)+count('power');
  const items=upgrades.flatMap(([k,name])=>count(k)?[name+(count(k)>1?' ×'+count(k):'')]:[]);
  for(const k of free)items.push(upgrades.find(([key])=>key===k)[1]+' (free)');
  const summary=[...items,'Status tier '+tier+(count('power')?' (+'+count('power')+')':''),
     count('recover')?'Recover '+count('recover')+' negative tier(s)':'',
     count('safe')?'No counterattack':'Counterattack possible',
     max===2&&house&&new Set(picks).size<2&&picks.length===2?'House rule · repeated pick':''].filter(Boolean).join(' · ');
  return {max,repeat,tier,summary,complete:picks.length===max};
}
