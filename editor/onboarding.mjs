export const checklistKey='larapaper-studio-checklist-v1';
export const checklistSteps=[
    {id:'edit',label:'Change the sample data',hint:'Edit the JSON and watch the preview follow.'},
    {id:'layouts',label:'See all four layouts',hint:'One template can fill every slot size.'},
    {id:'eink',label:'Preview in e-ink greys',hint:'Check contrast before it reaches the device.'},
    {id:'validate',label:'Validate the plugin',hint:'Render every layout and look for overflow.'},
    {id:'details',label:'Add an icon and description',hint:'Make it easy to recognise and share.'},
    {id:'export',label:'Export the recipe ZIP',hint:'Import it into LaraPaper.'},
];
const ids=checklistSteps.map(step=>step.id);
/** People who used the editor before the checklist existed do not need it opened for them. */
export function restoreChecklist(value,returning=false){
    let parsed;try{parsed=JSON.parse(value??'null');}catch{}
    if(!parsed||typeof parsed!=='object')return {done:[],hidden:returning};
    return {done:Array.isArray(parsed.done)?ids.filter(id=>parsed.done.includes(id)):[],hidden:parsed.hidden===true};
}
export function completeStep(state,id){
    return !ids.includes(id)||state.done.includes(id)?state:{...state,done:ids.filter(step=>step===id||state.done.includes(step))};
}

/** The address to share: short for a default branch, the full GitHub link otherwise. */
export function shareAddress(source,href){
    const url=new URL('./',href);
    const path=source.path?'/'+source.path:'';
    url.searchParams.set('repo',source.ref==='HEAD'?source.owner+'/'+source.repo+path:'https://github.com/'+source.owner+'/'+source.repo+'/tree/'+source.ref+path);
    return url.href.replaceAll('%2F','/').replaceAll('%3A',':');
}
export function moveSource(sources,key,next=null,copy=false){
    if(!sources[key])return sources;
    const result={...sources};
    if(next)result[next]=sources[key];
    if(!copy)delete result[key];
    return result;
}
export function sourceLabel(source){return source.owner+'/'+source.repo;}

/** What to tell someone after an import, and whether they need to add data first. */
export function importSummary(imported=[]){
    if(!imported.length)return {message:'Import complete.',needsData:false};
    const needsData=imported[0].needsData;
    const message=imported.length===1?'Imported '+imported[0].key+'.':'Imported '+imported.length+' plugins.';
    return {needsData,message:needsData?message+' '+(imported.length===1?'It':imported[0].key)+' has no sample data, so add some to see a full preview.':message};
}
