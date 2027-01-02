import {createRoot} from "react-dom/client";
import {useState,useEffect,useRef, type CSSProperties} from "react";
import {Sparkles, Heart, Flame, Zap, Orbit, Crown, Sun, Star, FolderOpen, Upload, Check, X, Download, Save, ChevronRight, Pencil, Shield, Plus, Info, BookOpen} from "lucide-react";

type Theme={type:string;name:string;themeCategory:string;quote:string;powerTags:string[];weaknessTag:string};
const theme=(type:string,themeCategory=""):Theme=>({type,name:"",themeCategory,quote:"",powerTags:["","",""],weaknessTag:""});
const newHero=()=>({characterId:"",qItem:"",qPhrase:"",civilianPortrait:"",qfactorPortrait:"",name:"",pronouns:"",houseAffiliation:"",houseBasicAttack:"",themeColor:"#6644D9",emblem:0,signatureThemeIndex:0,notes:"",
 themes:[theme("rainbow","Signature"),theme("rainbow"),theme("anchor"),theme("anchor")]});
type Hero=ReturnType<typeof newHero>;
const colors=[["Violet","#6644D9"],["Pink","#D9387A"],["Ocean","#2061C4"],["Teal","#007E78"],["Amber","#CC5809"],["Ruby","#B32C45"]];
const marks=[Zap, Heart, Flame, Crown, Star, Orbit, Sun, Shield];
const markNames=['Bolt','Heart','Fire','Crown','Star','Orbit','Sun','Shield'];
const palette={rainbow:['Signature','Approach','Fighting Style','Magic','Q-Gear'],anchor:['Goal','Memory','Occupation','Personality','Relationship','Stuff']};
const library="queerz-player-sheets-v1", tempKey="q.creation.v1";
const labels=['Identity','Themes','Review'];
const family=(t:Theme)=>t.type==="rainbow"?"Rainbow":"Realness";
function saveList(){const r=JSON.parse(localStorage.getItem(library)||'[]');return Array.isArray(r)?r:[]}
function id(){return crypto.randomUUID().replaceAll('-','')}
function emblemUri(hero:Hero){
  const node=document.getElementById("crest-icon")?.querySelector('svg');
  if(!node)return '';
  const xml=new XMLSerializer().serializeToString(node).replaceAll('currentColor','#22194b')
    .replace(/width="[^"]+"/,'width="124" x="38"').replace(/height="[^"]+"/,'height="124" y="38"');
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="'+hero.themeColor+'"/><circle cx="100" cy="100" r="82" fill="#ffdf66" stroke="#211840" stroke-width="5"/>'+xml+'</svg>');
}
export default function Home(){
 const [hero,setHero]=useState(newHero),[ready,setReady]=useState(false),[step,setStep]=useState(0),[now,setNow]=useState(0),[saved,setSaved]=useState<Hero[]>([]),[msg,setMsg]=useState(""),[hex,setHex]=useState(""),[code,setCode]=useState("");
 const importDialog=useRef<HTMLDialogElement>(null);
 const [fileMessage,setFileMessage]=useState(''),[reading,setReading]=useState(false);
 const sheetUrl=location.search==='?play=1'?'./index.html?play=1':'./index.html';
 const picker=useRef<HTMLInputElement>(null),drawer=useRef<HTMLDialogElement>(null),help=useRef<HTMLDialogElement>(null);
 useEffect(()=>{try{setSaved(saveList());const v=JSON.parse(localStorage.getItem(tempKey)||"null");
 const init=v?.themes?.length===4?v:{...newHero(),characterId:id()};setHero(init);setHex(init.themeColor)}
 catch{setMsg("Browser storage is unavailable. Enable storage to save a sheet.");}setReady(true)},[]);
 useEffect(()=>{if(ready&&hero.characterId)try{localStorage.setItem(tempKey,JSON.stringify(hero))}catch{setMsg("This browser couldn’t save your draft.")}},[hero,ready]);
 const patch=(v:Partial<Hero>)=>{setMsg('');setHero(h=>({...h,...v}))};
 const field=(v:Partial<Theme>)=>patch({themes:hero.themes.map((t,i)=>i===now?{...t,...v}:t)});
 const h=hero,t=h.themes[now],symbol=h.emblem,Icon=marks[symbol]||Zap;
 const swatch=colors.find(c=>c[1]===h.themeColor)?.[0]||"Custom";
 const validName=()=>{if(h.name.trim())return true; setStep(0);setMsg("Give your hero a name to start.");setTimeout(()=>document.getElementById('hero-name')?.focus(),0);return false};
 const go=(s:number)=>{if(!s||validName()){setStep(s);setMsg("");window.scrollTo(0,0)}};
 const make=()=>{
  const sheet={...h,name:h.name.trim(),civilianPortrait:h.civilianPortrait?.trim()||emblemUri(h),qfactorPortrait:h.qfactorPortrait?.trim()||"",themes:h.themes.map((th,i)=>{
    const tags=th.powerTags.map(a=>a.trim());
    if(i===h.signatureThemeIndex&&h.houseBasicAttack.trim())tags.push(h.houseBasicAttack.trim());
    return {...th,powerTags:tags,unlockedTags:tags.length};
  })};
  return sheet;
 };
 function save(open:boolean){
  if(!validName()||!ready)return;
  const sheet=make();
  try{
    const all=[sheet,...saveList().filter(x=>x.characterId!==sheet.characterId)];
    localStorage.setItem(library,JSON.stringify(all));setSaved(all);setMsg("Saved on this browser.");
    if(open){localStorage.removeItem(tempKey);openSheet(sheet.characterId);}
  }catch{setMsg("Storage is full or disabled. Download a JSON copy before closing.")}
 }
 function openSheet(key:string,raw?:string){
   if (key===hero.characterId) localStorage.removeItem(tempKey);sessionStorage.removeItem('q.import');sessionStorage.setItem('q.openNext',key);
   if(raw)sessionStorage.setItem('q.import',raw);
   sessionStorage.setItem('q.nextCode',code.trim());location.assign(sheetUrl)
 }
 function download(){
   if(!validName())return;
   const blob=new Blob([JSON.stringify(make(),null,2)],{type:"application/json"});
   const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=h.name.trim()+"-queerz.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 function clear(){
  if((h.name||h.themes.some(a=>a.name))&&!confirm('Start a new draft? Save your current draft first if you want to keep it. Saved sheets will stay here.'))return;
  const value={...newHero(),characterId:id()};setHero(value);setHex(value.themeColor);setStep(0);setNow(0);setMsg("");drawer.current?.close()
 }
 async function upload(file?:File){
  if(!file||reading)return;
  if(picker.current)picker.current.value="";
  drawer.current?.close();
  setReading(true);
  setFileMessage('Reading '+file.name+'…');
  importDialog.current?.showModal();
  try{
   if(file.size>1800000)throw Error('This file exceeds the Creator’s 1.8 MB limit. Open the Player sheet and choose Upload JSON there.');
   const text=await file.text().catch(()=>{throw Error('Could not read this file. Save a copy to your device or paste its contents on the Player sheet.')});
   const j=JSON.parse(text.trim());
   if(typeof j?.name!=='string'||!j.name.trim()|| (j.themes?.length!==4 && j.rainbowThemes?.length+j.realnessThemes?.length!==4))throw Error('Choose an exported QUEERZ! character with a name and four themes.');
   // Keep an exported identity across browsers. Older sheets may lack an ID.
   if(typeof j.characterId!=='string'||!j.characterId.trim()||j.characterId.length>150)j.characterId=id();
   setFileMessage('Opening '+j.name+' on the Player sheet…');
   openSheet(j.characterId,JSON.stringify(j));
  }catch(e){
   setReading(false);
   setFileMessage(e instanceof SyntaxError?'Invalid JSON. Use the complete file from Export JSON.':
     e instanceof DOMException?'The browser could not transfer this file. Try Upload JSON directly on the Player sheet.':
     e instanceof Error?e.message:'Could not import that file.');
  }
 }
 const pickColor=(v:string)=>{setHex(v);if(/^#[0-9a-f]{6}$/i.test(v))patch({themeColor:v.toUpperCase()})};
 const progress=h.themes.filter(a=>a.name.trim()).length;
 return <div className="page" style={{'--hue':h.themeColor} as CSSProperties}>
  <header className="mast"><div className="wrap">
   <div className="brand" aria-label="QUEERZ!"><span>QUEERZ!</span><Sparkles size={24}/></div>
   <div className="brandlabel">Player companion</div>
   <nav><button className="text" onClick={()=>help.current?.showModal()}><BookOpen size={18}/><span>How to play</span></button>
   <button className="slim" onClick={()=>{setSaved(saveList());drawer.current?.showModal()}}><FolderOpen size={18}/> My heroes {saved.length>0&&<b>{saved.length}</b>}</button></nav>
  </div></header>
  <main className="wrap">
   <div className="upper"><h1>{['Create your hero','Build your themes','Ready to play?'][step]}</h1>
    <div className="steps">{labels.map((label,i)=><button key={label} aria-current={i===step?'step':undefined} onClick={()=>go(i)}><span>{i<step?<Check size={16}/>:i+1}</span>{label}</button>)}</div>
   </div>
   <div className="spread">
   <section className="editor">
    {step===0&&<>
     <h2>Who’s behind the mask?</h2>
     <p>Start with a name. You can change the rest as your hero takes shape.</p>
     <div className="pair"><label>Hero name<input id="hero-name" maxLength={90} value={h.name} autoComplete="off" placeholder="Your hero’s name" onChange={e=>patch({name:e.target.value})} onKeyDown={e=>{if(e.key==="Enter")go(1)}}/></label>
     <label>Pronouns <small>optional</small><input maxLength={45} placeholder="e.g. they/she" value={h.pronouns} onChange={e=>patch({pronouns:e.target.value})}/></label></div>
     <div className="group"><div className="label">Hero color <small>{swatch}</small></div><div className="colors">{colors.map(([name,color])=><button className="color" key={color} style={{backgroundColor:color}} aria-label={name+" "+color} aria-pressed={color===h.themeColor} title={name+" "+color} onClick={()=>pickColor(color)}>{color===h.themeColor&&<Check size={19} color="white" strokeWidth={3}/>}</button>)}<input className="hex" aria-label="Custom hex color" maxLength={7} value={hex} placeholder="#6644D9" onChange={e=>pickColor(e.target.value)} onBlur={()=>setHex(h.themeColor)}/></div></div>
     <div className="group"><div className="label">Emblem <small>{markNames[symbol]}</small></div>
     <div className="marks">{marks.map((Mark,i)=><button key={i} aria-label={markNames[i]} title={markNames[i]} aria-pressed={symbol===i} onClick={()=>patch({emblem:i})}><Mark size={23} strokeWidth={2.25}/></button>)}</div></div>
     <details><summary>Q-Factor &amp; portraits <small>optional</small></summary>
      <p>Share your entrance when you activate. If the item helps you roll, choose it as one of your Signature power tags in the next step.</p>
      <div className="pair"><label>Item or style<input value={h.qItem||""} maxLength={80} placeholder="Prism gloves" onChange={e=>patch({qItem:e.target.value})}/></label>
      <label>Transformation phrase<input value={h.qPhrase||""} maxLength={140} placeholder="Q-Factor, activate!" onChange={e=>patch({qPhrase:e.target.value})}/></label></div>
      <div className="pair"><label>Civilian portrait URL<input type="url" value={h.civilianPortrait||""} placeholder="Use my emblem" onChange={e=>patch({civilianPortrait:e.target.value})}/></label>
      <label>Q-Factor portrait URL<input type="url" value={h.qfactorPortrait||""} placeholder="https://…" onChange={e=>patch({qfactorPortrait:e.target.value})}/></label></div>
     </details>
     <details><summary>House &amp; basic attack <small>optional</small></summary>
      <div className="pair"><label>House<input value={h.houseAffiliation} maxLength={90} placeholder="Your team’s name" onChange={e=>patch({houseAffiliation:e.target.value})}/></label><label>Basic attack<input value={h.houseBasicAttack} maxLength={90} placeholder="A move your House shares" onChange={e=>patch({houseBasicAttack:e.target.value})}/></label></div>
      <p>We’ll put your House attack in the fourth power slot of your Signature theme.</p>
     </details>
     <div className="actions"><button className="sub" onClick={()=>save(true)}>Skip to sheet</button><button className="primary" onClick={()=>go(1)}>Build themes</button></div>
    </>}
    {step===1&&<>
      <h2>What makes you, you?</h2><p>Four themes describe your powers and your life. Your Signature is a Rainbow theme. Keep at least one Realness theme for a standard hero.</p>
      <div className="tabs">{h.themes.map((th,i)=><button key={i} onClick={()=>setNow(i)} aria-pressed={i===now}><b>{i+1}</b> {i===h.signatureThemeIndex?'Signature':family(th)}</button>)}</div>
      <div className="pair"><label>Theme name<input maxLength={85} value={t.name} onChange={e=>field({name:e.target.value})} placeholder={t.type==='rainbow'?'e.g. Echo magic':'e.g. Night-shift DJ'}/></label>
      <label>Family<select value={t.type} onChange={e=>{
       const type=e.target.value;
       if(type==='anchor'&&now===h.signatureThemeIndex){const idx=h.themes.findIndex((a,i)=>a.type==='rainbow'&&i!==now);if(idx===-1){setMsg('Keep a Rainbow theme for your Signature.');return}
       patch({signatureThemeIndex:idx,themes:h.themes.map((a,i)=>i===now?{...a,type,themeCategory:""}:i===idx?{...a,themeCategory:"Signature"}:a)});}
       else field({type,themeCategory:""});
      }}><option value="rainbow">Rainbow</option><option value="anchor">Realness</option></select></label></div>
      <div className="pair"><label>Theme type<input maxLength={70} list="kinds" value={t.themeCategory} onChange={e=>field({themeCategory:e.target.value})} placeholder="Choose or write your own"/></label>
      <datalist id="kinds">{palette[t.type as keyof typeof palette].map(k=><option key={k} value={k}/>)}</datalist>
      <label>{t.type==='rainbow'?'Runway':'Anchor'}<input maxLength={210} value={t.quote} placeholder={t.type==="rainbow"?"What drives you?":"What grounds you?"} onChange={e=>field({quote:e.target.value})}/></label></div>
      {t.type==='rainbow'&&now!==h.signatureThemeIndex&&<button className="link" onClick={()=>patch({signatureThemeIndex:now,themes:h.themes.map((th,i)=>i===now?{...th,themeCategory:"Signature"}:i===h.signatureThemeIndex?{...th,themeCategory:th.themeCategory==='Signature'?'':th.themeCategory}:th)})}>Make this my Signature</button>}
      <div className="group"><div className="label">Power tags <small>When does this theme help?</small></div><div className="tags">{t.powerTags.map((val,i)=><input key={i} aria-label={'Power tag '+(i+1)} maxLength={100} value={val} placeholder={(t.type==='rainbow'?['Sonic shield','Perfect pitch','Throw my voice']:['Read a room','Club contacts','Mix on the fly'])[i]} onChange={e=>field({powerTags:t.powerTags.map((a,j)=>j===i?e.target.value:a)})}/>)}</div></div>
      <label>Weakness tag<input maxLength={100} value={t.weaknessTag} placeholder="What gets in your way?" onChange={e=>field({weaknessTag:e.target.value})}/></label>
      <div className="actions"><button className="sub" onClick={()=>now?setNow(now-1):go(0)}>Back</button>{now<3&&<button className="text" onClick={()=>go(2)}>Review</button>}<button className="primary" onClick={()=>{if(now<3){setNow(now+1);window.scrollTo(0,0)}else go(2)}}>{now<3?'Next theme':'Review hero'}</button></div>
    </>}
    {step===2&&<>
     <h2>{h.name}</h2><p>{progress===4?'Review your themes before opening the sheet.':'You can finish any blank fields on your sheet.'} Changes to this draft stay in this browser.</p>
     {h.themes.map((a,i)=><button className="row" key={i} onClick={()=>{setNow(i);go(1)}}><span><strong>{a.name||'Theme '+(i+1)}</strong><small>{i===h.signatureThemeIndex?'Signature · ':''}{family(a)} · {a.powerTags.filter(v=>v.trim()).length} power {a.powerTags.filter(v=>v.trim()).length===1?"tag":"tags"} {a.weaknessTag?'· weakness set':''}</small></span><Pencil size={18}/></button>)}
     {!h.themes.some(a=>a.type==='anchor')&&<p>Standard heroes have a Realness theme. Check this mix with your MC.</p>}
     <label>Table code <small>optional</small><input spellCheck={false} maxLength={32} value={code} onChange={e=>setCode(e.target.value)} placeholder="Paste the MC’s code here or join later"/></label>
     <p>Your full sheet stays on this device. Join from your sheet to share a summary and rolls with the MC.</p>
     <div className="actions"><button className="sub" onClick={download}><Download size={17}/> Export JSON</button><button className="primary" onClick={()=>save(true)}>Save &amp; open sheet</button></div>
    </>}
    {msg&&<div role="status" className="notice"><Info size={18}/>{msg}</div>}
   </section>
   <aside>
    <div className="card">
     <div className="cap"><span>QUEERZ!</span><b>HERO CARD</b></div>
     <div className="art"><div className="ray"/><div className="burst"/><div className="medal" id="crest-icon"><Icon size={110} strokeWidth={1.75} color="currentColor" fill="#ffda46"/></div><Sparkles className="spark s1"/><Sparkles className="spark s2"/><Star className="spark s3"/></div>
     <div className="identity"><div className="alias">{h.name.trim()||'Your hero'}</div><div>{[h.pronouns,h.houseAffiliation].filter(Boolean).join("  /  ")||'Independent hero'}</div></div>
     <div className="bar">{h.themes.map((a,i)=><button key={i} onClick={()=>{setNow(i);go(1)}} title={a.name||family(a)} aria-label={'Edit theme '+(i+1)}>{i===h.signatureThemeIndex?<Star size={20}/>:a.type==='anchor'?<Heart size={20}/>:<Sparkles size={20}/>}<span>{i===h.signatureThemeIndex?'Signature':family(a)}</span></button>)}</div>
    </div>
    <div className="tools"><button className="text" onClick={()=>picker.current?.click()}><Upload size={17}/> Import JSON</button><button className="text" onClick={()=>location.assign(sheetUrl+'#paste-json')}>Paste JSON</button><button className="text" onClick={clear}><Plus size={18}/> New hero</button></div>
    <input ref={picker} type="file" accept=".json,application/json" hidden onChange={e=>upload(e.target.files?.[0])}/>
   </aside></div>
   <footer>QUEERZ! <span>Online playtest</span><button className="text" onClick={()=>save(false)}><Save size={16}/> Save in this browser</button></footer>
  </main>
  <dialog ref={drawer}><div className="top"><h2>My heroes</h2><button aria-label="Close" onClick={()=>drawer.current?.close()}><X/></button></div><p>Saved on this browser. Use Export JSON on the sheet to take your hero to another device.</p>
   {saved.length===0&&<p>No heroes saved yet. Give your hero a name and choose Skip to sheet to save a first draft.</p>}
   {saved.map(s=><button key={s.characterId} className="row" onClick={()=>openSheet(s.characterId)}><span><strong>{s.name}</strong><small>{s.pronouns||"Hero"} · {s.characterId.slice(-4)}</small></span><ChevronRight/></button>)}
   <div className="actions"><button className="sub" onClick={()=>picker.current?.click()}>Import JSON</button><button className="primary" onClick={clear}>New hero</button></div>
   <button className="text" onClick={()=>location.assign(sheetUrl+'#paste-json')}>Paste JSON on Player sheet</button>
  </dialog>
  <dialog ref={importDialog} aria-labelledby="importTitle" onCancel={e=>{if(reading)e.preventDefault()}}>
   <h2 id="importTitle">Import character</h2>
   <p role="status" style={{overflowWrap:'anywhere'}}>{fileMessage}</p>
   {!reading&&<><div className="actions"><button className="sub" onClick={()=>importDialog.current?.close()}>Close</button>
    <button className="primary" onClick={()=>picker.current?.click()}>Try again</button></div>
    <p><a href={sheetUrl}>Open Player sheet</a> · <a href={sheetUrl+'#paste-json'}>Paste JSON</a></p></>}
  </dialog>
  <dialog ref={help}><div className="top"><h2>First session</h2><button aria-label="Close" onClick={()=>help.current?.close()}><X/></button></div>
   <h3>Make a hero</h3><p>Name your character and choose an emblem. Build four themes or select Skip to sheet to explore the moves first. A Rainbow theme describes your heroic side. A Realness theme describes life outside the mask.</p>
   <h3>Join your friends</h3><p>Open your sheet and paste the MC’s 16-character code. Press Join table. You can practise rolling alone without a code. Everyone should use their own browser profile.</p>
   <h3>See the scene</h3><p>Look for Live sync. View scene opens the latest backdrop, character and music. If a track is waiting for permission, use Play music on your device.</p>
   <h3>Make your first move</h3><p>Describe your action to the MC, select a move such as Get a Clue and choose the tags that help. Roll once. If the MC sends an incoming status, Resist rolls automatically.</p>
   <h3>Keep your work</h3><p>Save character updates in this browser and export a JSON backup before you close the tab. Open My heroes next time. Keep the code in your group.</p>
   <button className="primary" onClick={()=>help.current?.close()}>Got it</button>
  </dialog>
 </div>;
}

createRoot(document.getElementById('creator')!).render(<Home />);
