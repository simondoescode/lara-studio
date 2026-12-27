import YAML from 'yaml';
import {ensureList,readSettings} from './settings-editor.mjs';

// The categories LaraPaper and TRMNL recipes use most.
export const categories=['analytics','art','calendar','comics','custom','discovery','education','entertainment','environment','finance','games','humor','images','life','nature','news','personal','productivity','programming','sports','travel'];
export const descriptionLimit=200;

const words=value=>String(value??'').split(',').map(item=>item.trim().toLowerCase()).filter(Boolean);
const authorOf=url=>String(url??'').match(/^https?:\/\/(?:www\.)?github\.com\/([a-z0-9-]+)(?:\/|$)/i)?.[1]??'';

/** The gallery details in settings.yml, kept in the author_bio field that recipes already use. */
export function readDetails(source){
    const {fields,metadata}=readSettings(source);
    const about=fields.find(field=>field.field_type==='author_bio')??{};
    return {title:typeof metadata.name==='string'?metadata.name:'',description:typeof about.description==='string'?about.description:'',categories:words(about.category),author:authorOf(about.github_url)};
}

export function updateDetails(source,{description,categories,author}){
    const before=readDetails(source);
    const next={description:description.trim(),category:categories.join(','),github_url:author.trim()?'https://github.com/'+author.trim():''};
    if(author.trim().toLowerCase()===before.author.toLowerCase())delete next.github_url;
    if(next.description===before.description.trim()&&next.category===before.categories.join(',')&&!('github_url' in next))return source;
    const settings=readSettings(source);
    const {doc,fields,path}=settings;
    let index=fields.findIndex(field=>field.field_type==='author_bio');
    if(index<0){
        // A new list has to belong to the document before it can be found by path.
        ensureList(settings).items.unshift(YAML.createNode({keyname:'author_bio',name:'About This Plugin',field_type:'author_bio'}));
        index=0;
    }
    for(const [key,value] of Object.entries(next)){
        if(value)doc.setIn([...path,index,key],value);
        else if(doc.hasIn([...path,index,key]))doc.deleteIn([...path,index,key]);
    }
    return String(doc);
}

/** A picked drawing on a dark tile, so it reads on light and dark backgrounds and at 24 pixels. */
export function iconTile(drawing){
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="#24231f"/><g transform="translate(9 9) scale(1.25)" fill="none" stroke="#f7f4ec" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+drawing+'</g></svg>\n';
}
export function toBase64(bytes){
    let text='';
    for(let start=0;start<bytes.length;start+=32768)text+=String.fromCharCode(...bytes.subarray(start,start+32768));
    return btoa(text);
}
export function filterGallery(plugins,query,category){
    const terms=query.toLowerCase().split(/\s+/).filter(Boolean);
    return plugins.filter(plugin=>(!category||plugin.categories.includes(category))
        &&terms.every(term=>[plugin.title,plugin.description,plugin.author,...plugin.categories].join(' ').toLowerCase().includes(term)));
}

// Examples that need no accounts or setup come first.
const examples=['daily-brief','energy-dashboard'];
/** A few gallery plugins for the start screen, without those already in the workspace. */
export function suggestPlugins(gallery,sources,count=4){
    const added=new Set(sources.filter(source=>source?.owner===gallery.owner&&source.repo===gallery.repo).map(source=>source.path));
    const rest=gallery.plugins.filter(plugin=>!added.has(plugin.path));
    return [...rest.filter(plugin=>examples.includes(plugin.name)),...rest.filter(plugin=>!examples.includes(plugin.name))].slice(0,count);
}
