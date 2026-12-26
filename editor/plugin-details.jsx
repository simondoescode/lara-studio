import {useEffect,useRef,useState} from 'react';
import {Alert,Autocomplete,Box,Button,Dialog,DialogActions,DialogContent,DialogTitle,IconButton,LinearProgress,Stack,TextField,Tooltip,Typography} from '@mui/material';
import {Camera,Check,Trash2,Upload} from 'lucide-react';
import {route} from './workspace';
import {previewRequest} from './transport';
import {useFrameworkContext} from './framework-context';
import {PluginBadge} from './plugin-badge';
import {pluginIcons} from './plugin-icons.mjs';
import {capturePreview,prepareIcon,prepareThumbnail} from './plugin-images.mjs';
import {categories,descriptionLimit,iconTile,readDetails,toBase64,updateDetails} from './plugin-details.mjs';

const dataUrl=({bytes,type})=>'data:'+type+';base64,'+toBase64(bytes);

/** Sets what a plugin looks like in lists, the gallery and LaraPaper’s catalogue. */
export function PluginDetails({plugin,sample,model,onSaved,onClose}){
    // undefined is unchanged, null is removed.
    const [icon,setIcon]=useState();
    const [thumbnail,setThumbnail]=useState();
    const [savedThumbnail,setSavedThumbnail]=useState(null);
    const [settings,setSettings]=useState(null);
    const [details,setDetails]=useState({description:'',categories:[],author:''});
    const [query,setQuery]=useState('');
    const [busy,setBusy]=useState('');
    const [error,setError]=useState('');
    const [settingsNote,setSettingsNote]=useState('');
    const framework=useFrameworkContext(plugin.key);
    const live=useRef(true);
    const draft=model.drafts[plugin.key+'/settings.yml'];

    useEffect(()=>{
        live.current=true;
        let url;
        if(plugin.hasThumbnail)previewRequest(route({image:'thumbnail',plugin:plugin.key}),{cache:'no-store'}).then(async response=>{
            if(!response.ok||!live.current)return;
            url=URL.createObjectURL(await response.blob());setSavedThumbnail(url);
        }).catch(()=>{});
        if(draft)setSettingsNote('settings.yml has unsaved changes. Save or reset it first to edit these details.');
        else model.readSettings(plugin.key).then(file=>{
            if(!live.current)return;
            const {description,categories,author}=readDetails(file.text);
            setDetails({description,categories,author});setSettings(file);
        }).catch(failure=>{if(live.current)setSettingsNote('Fix settings.yml to edit these details. '+failure.message);});
        return()=>{live.current=false;if(url)URL.revokeObjectURL(url);};
    },[]);

    async function run(name,action){
        setBusy(name);setError('');
        try{await action();}catch(failure){if(live.current)setError(failure.message);}
        finally{if(live.current)setBusy('');}
    }
    function upload(event,prepare,set){
        const [file]=event.target.files;
        event.target.value='';
        if(file)run('image',async()=>{const image=await prepare(file);if(live.current)set(image);});
    }
    function pick(event){
        const drawing=event.currentTarget.querySelector('svg').innerHTML;
        setError('');setIcon({bytes:new TextEncoder().encode(iconTile(drawing)),type:'image/svg+xml'});
    }
    const capture=()=>run('capture',async()=>{
        const text=name=>model.drafts[plugin.key+'/'+name]?.text;
        const drafts={blade:text('full.blade.php'),data:text('fixtures/'+sample.split('/')[1]+'.json'),shared:text('shared.blade.php')};
        const headers={Accept:'application/json, text/html'};
        const options=Object.values(drafts).some(value=>value!==undefined)?{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(drafts)}:{headers};
        const response=await previewRequest(route({screen:'1',sample,size:'full'}),{...options,cache:'no-store'});
        if(!response.ok)throw new Error('Fix the preview before taking a thumbnail. '+((await response.json().catch(()=>null))?.error??''));
        const image=await capturePreview(await response.text(),framework.version,framework.asset?.url);
        if(live.current)setThumbnail(image);
    });
    const save=event=>{
        event.preventDefault();
        run('save',async()=>{
            const changes={};
            if(icon!==undefined)changes.icon=icon&&toBase64(icon.bytes);
            if(thumbnail!==undefined)changes.thumbnail=thumbnail&&toBase64(thumbnail.bytes);
            if(settings){
                const content=updateDetails(settings.text,details);
                if(content!==settings.text)changes.settings={content,revision:settings.revision};
            }
            if(Object.keys(changes).length)await model.manage('details',plugin.key,undefined,undefined,changes);
            onSaved();
        });
    };
    const iconSource=icon===undefined?plugin.icon:icon&&dataUrl(icon);
    const thumbnailSource=thumbnail===undefined?savedThumbnail:thumbnail&&dataUrl(thumbnail);
    const shown=pluginIcons.filter(([name,words])=>(name+' '+words).toLowerCase().includes(query.trim().toLowerCase()));
    const set=(key,value)=>setDetails(old=>({...old,[key]:value}));
    const authorValid=!details.author.trim()||/^[a-z0-9-]{1,39}$/i.test(details.author.trim());
    const blocked=Boolean(busy);
    return <Dialog open fullWidth maxWidth="sm" onClose={()=>{if(busy!=='save')onClose();}} aria-labelledby="plugin-details-title">
        <Box component="form" onSubmit={save} sx={{display:'flex',flexDirection:'column',minHeight:0}}>
            <DialogTitle id="plugin-details-title">Icon and details</DialogTitle>
            {blocked&&<LinearProgress aria-label="Working"/>}
            <DialogContent><Stack spacing={2.5}>
                <Box component="section" aria-labelledby="plugin-icon-heading">
                    <Stack direction="row" spacing={1.5} sx={{alignItems:'center',mb:1}}>
                        {iconSource?<img src={iconSource} alt="Current icon" width="48" height="48" className="studio-plugin-icon"/>:<PluginBadge name={plugin.label} size={48}/>}
                        <Box sx={{flex:1,minWidth:0}}><Typography id="plugin-icon-heading" variant="subtitle2" component="h3">Icon</Typography><Typography variant="caption" color="text.secondary">Pick one below, or upload a square image.</Typography></Box>
                        <Button component="label" size="small" variant="outlined" disabled={blocked} startIcon={<Upload size={16}/>}>Upload<input type="file" hidden aria-label="Upload icon" accept=".svg,.png,.jpg,.jpeg,.webp,image/*" onChange={event=>upload(event,prepareIcon,setIcon)}/></Button>
                        {iconSource&&<Tooltip title="Remove icon"><IconButton size="small" aria-label="Remove icon" disabled={blocked} onClick={()=>setIcon(plugin.icon?null:undefined)}><Trash2 size={16}/></IconButton></Tooltip>}
                    </Stack>
                    <TextField size="small" fullWidth placeholder="Search icons" value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==='Enter')event.preventDefault();}} slotProps={{htmlInput:{'aria-label':'Search icons'}}}/>
                    <Box className="studio-icon-grid" role="group" aria-label="Icons">
                        {shown.map(([name,,Icon])=><Tooltip key={name} title={name}><IconButton aria-label={name} disabled={blocked} onClick={pick}><Icon size={20}/></IconButton></Tooltip>)}
                        {!shown.length&&<Typography variant="caption" color="text.secondary" sx={{gridColumn:'1 / -1',p:1}}>No icon matches. Try another word, or upload your own.</Typography>}
                    </Box>
                </Box>
                <Box component="section" aria-labelledby="plugin-thumbnail-heading">
                    <Typography id="plugin-thumbnail-heading" variant="subtitle2" component="h3">Thumbnail</Typography>
                    <Stack direction={{xs:'column',sm:'row'}} spacing={1.5} sx={{mt:0.5}}>
                        <Box className="studio-thumbnail" sx={{width:{xs:'100%',sm:220}}}>{thumbnailSource?<img src={thumbnailSource} alt="Current thumbnail"/>:<Typography variant="caption">No thumbnail yet</Typography>}</Box>
                        <Stack spacing={1} sx={{alignItems:'flex-start'}}>
                            <Typography variant="caption" color="text.secondary">Shown on the plugin’s gallery card.</Typography>
                            <Button size="small" variant="outlined" disabled={blocked||framework.status==='loading'} startIcon={<Camera size={16}/>} onClick={capture}>{busy==='capture'?'Capturing…':'Use the preview'}</Button>
                            <Button component="label" size="small" disabled={blocked} startIcon={<Upload size={16}/>}>Upload image<input type="file" hidden aria-label="Upload thumbnail" accept=".png,.jpg,.jpeg,.webp,image/*" onChange={event=>upload(event,prepareThumbnail,setThumbnail)}/></Button>
                            {thumbnailSource&&<Button size="small" color="inherit" disabled={blocked} startIcon={<Trash2 size={16}/>} onClick={()=>setThumbnail(plugin.hasThumbnail?null:undefined)}>Remove</Button>}
                        </Stack>
                    </Stack>
                </Box>
                <Stack component="section" spacing={1.5} aria-label="Details">
                    {settingsNote&&<Alert severity="info">{settingsNote}</Alert>}
                    <TextField label="Description" size="small" fullWidth multiline maxRows={4} disabled={blocked||!settings} value={details.description} onChange={event=>set('description',event.target.value.replace(/\n/g,' '))} slotProps={{htmlInput:{maxLength:descriptionLimit}}} helperText={details.description.length+' of '+descriptionLimit}/>
                    <Autocomplete multiple size="small" options={categories} value={details.categories} disabled={blocked||!settings} getOptionDisabled={()=>details.categories.length>=2} onChange={(_,value)=>set('categories',value)} isOptionEqualToValue={(option,value)=>option===value}
                        renderInput={params=><TextField {...params} label="Categories" helperText="Choose one or two."/>}/>
                    <TextField label="Author’s GitHub username" size="small" fullWidth disabled={blocked||!settings} value={details.author} error={!authorValid} onChange={event=>set('author',event.target.value)} helperText={authorValid?undefined:'Enter only the username.'} slotProps={{htmlInput:{spellCheck:false,autoCapitalize:'none'}}}/>
                </Stack>
                {error&&<Alert severity="error">{error}</Alert>}
            </Stack></DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={busy==='save'}>Cancel</Button>
                <Button type="submit" variant="contained" disabled={blocked||!authorValid} startIcon={<Check size={16}/>}>{busy==='save'?'Saving…':'Save'}</Button>
            </DialogActions>
        </Box>
    </Dialog>;
}
