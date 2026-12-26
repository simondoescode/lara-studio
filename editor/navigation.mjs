// How the browser's Back and Forward buttons map onto the editor.
//
// Every history entry records a place (plugin state, section and file), a few details that Back
// restores but that never add a step of their own, and the screens open on top of it.
const known=['start','gallery','repo','import','settings','files','dialog','tool'];
// Screens that Forward or a refresh can open again. The rest depend on what was being done.
const reopens=new Set(['start','gallery','repo','import','settings','files']);

/** The entry saved in history.state, or null when the page was opened from a link. */
export function readEntry(state){
    const entry=state?.studio;
    if(!entry||!Number.isInteger(entry.index)||!Array.isArray(entry.stack)||!entry.place)return null;
    return {...entry,stack:entry.stack.filter(name=>known.includes(name))};
}
const samePlace=(a,b)=>a.sample===b.sample&&a.section===b.section&&a.file===b.file;
const sameDetails=(a,b)=>a.size===b.size&&a.compare===b.compare&&a.show===b.show&&a.repo===b.repo;
const topOf=entry=>entry.stack.at(-1)??null;
// Choosing something from the start screen or the file drawer should lead back to it.
const leadsBack=top=>top===null||top==='start'||top==='files';

/**
 * Decide how history follows the editor.
 * next is {place,screen}; settle means the editor just loaded or followed Back, so nothing new happened.
 * Returns null, {go:-n}, {replace:entry} or {push:entry}.
 */
export function planEntry(entry,{place,screen=null},settle=false){
    if(!entry)return {replace:{index:0,place,stack:screen?[screen]:[],landed:Boolean(screen)}};
    const top=topOf(entry);
    if(screen!==top){
        const below=screen===null?-1:entry.stack.lastIndexOf(screen);
        if(screen!==null&&below<0){
            return leadsBack(top)
                ?{push:{index:entry.index+1,place,stack:[...entry.stack,screen],landed:entry.landed}}
                :{replace:{...entry,place,stack:[...entry.stack.slice(0,-1),screen]}};
        }
        // A screen the page was opened on has no entry beneath it, so closing it must not leave the page.
        const steps=entry.stack.length-1-Math.max(below,entry.landed?0:-1);
        return steps>0?{go:-steps}:{replace:{...entry,place,stack:[],landed:false}};
    }
    if(samePlace(entry.place,place)){
        if(sameDetails(entry.place,place))return null;
        if(!settle&&!screen&&entry.place.show==='preview'&&place.show==='code')return {push:{index:entry.index+1,place,stack:[],landed:false,fromPreview:true}};
        if(!settle&&!screen&&entry.fromPreview&&place.show==='preview')return {go:-1};
        return {replace:{...entry,place}};
    }
    return settle||screen?{replace:{...entry,place}}:{push:{index:entry.index+1,place,stack:[],landed:false}};
}

/**
 * What to do after Back or Forward lands on an entry. Entries whose plugin was deleted or renamed,
 * and dialogs that cannot be reopened, are passed over. Returns {show:entry}, {go:n} or {stay:true}.
 */
export function planVisit(from,entry,available){
    const top=topOf(entry);
    if((top===null||reopens.has(top))&&available(entry))return {show:entry};
    const moved=entry.index-(from?.index??entry.index);
    if(moved>0)return {go:-moved,returning:true};
    return entry.index>0?{go:-1}:{stay:true};
}

/** The address for an entry: enough to open the same file or screen after a refresh or from a link. */
export function entryQuery({place,stack}){
    const query={};
    if(place.sample){query.sample=place.sample;query.size=place.size;}
    if(place.compare)query.compare='1';
    if(place.sample){query.section=place.section;if(place.file)query.file=place.file;}
    const top=stack.at(-1);
    if(top==='repo'&&place.repo)query.repo=place.repo;
    else if(['start','gallery','repo'].includes(top))query.screen=top;
    return query;
}
