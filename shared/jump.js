// Both table views use the same small keyboard-accessible navigator.
export function navigatorFor(host){
    const menu=document.createElement('select');
    menu.className='table-jump';
    menu.setAttribute('aria-label','Jump to section');
    const options=host?{
        'Table & spotlight':'#tableForm','Campaign script':'#toggleScriptBtn','Scenes':'#environmentSelect',
        'Music':'#musicSelect','Roll history':'#diceRollsContainer','Request a move':'#moveSlot',
        'Tags & undo':'#playerTagsContainer','Encounter':'#encounterCountersContent'
    }:{
        'My table':'#tableForm','Character':'#characterName','Moves':'.move-icons','Juice & clues':'#juiceCount',
        'Tags & statuses':'#storyTagList','Roll':'#rollBtn','Burnt tags':'#burntTagList',
        'Theme 1':'#theme0','Theme 2':'#theme1','Theme 3':'#theme2','Theme 4':'#theme3'
    };
    menu.add(new Option('Jump to…',''));
    for(const [name,id] of Object.entries(options))menu.add(new Option(name,id));
    menu.onchange=()=>{
        const id=menu.value;menu.selectedIndex=0;
        if(!id)return;
        const node=document.querySelector(id);
        if(id==='#toggleScriptBtn')return node.click();
        if(!node)return;
        for(let p=node.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
        node.setAttribute('tabindex',node.getAttribute('tabindex')||'-1');
        node.focus({preventScroll:true});
        node.scrollIntoView({block:'center'});
    };
    if(host)document.getElementById('toggleScriptBtn').after(menu);
    else document.body.append(menu);
}
