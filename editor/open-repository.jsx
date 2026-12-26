import {useEffect,useRef,useState} from 'react';
import {Alert,Box,Button,Checkbox,CircularProgress,Dialog,DialogActions,DialogContent,DialogTitle,FormControlLabel,Link,List,ListItem,ListItemButton,ListItemIcon,ListItemText,Stack,TextField,Typography} from '@mui/material';
import {Download,Search} from 'lucide-react';
import {hosted} from './transport';
import {PluginCard} from './plugin-card';
import {useBusy} from './use-navigation';
import {readDetails} from './plugin-details.mjs';

const layoutNames={full:'Full',half_horizontal:'Half horizontal',half_vertical:'Half vertical',quadrant:'Quadrant'};
function details(plugin){
    const layouts=plugin.layouts.length===1?'One template for every layout':plugin.layouts.map(key=>layoutNames[key]).join(', ');
    return layouts+' · '+(plugin.samples?plugin.samples+' sample'+(plugin.samples===1?'':'s'):'no sample data')+(plugin.tooLarge?' · too large to open':'');
}

/** Lists the plugins in a repository. Nothing is added to the workspace until the person chooses. */
export function OpenRepository({initial='',model,onImported,onClose,onFound,onBusy}){
    const [address,setAddress]=useState(initial);
    const [scan,setScan]=useState(null);
    const [chosen,setChosen]=useState([]);
    const [busy,setBusy]=useState('');
    const [error,setError]=useState('');
    const [about,setAbout]=useState({});
    const active=useRef(null);
    const limit=hosted.github.maxSelection;
    useEffect(()=>{if(initial)find(initial);return()=>active.current?.abort();},[]);

    async function find(value){
        active.current?.abort();
        const controller=active.current=new AbortController();
        setBusy('scan');setError('');setScan(null);setAbout({});
        try{
            const found=await hosted.github.scan(value,{signal:controller.signal});
            if(controller.signal.aborted)return;
            const usable=found.plugins.filter(plugin=>!plugin.tooLarge);
            setScan(found);
            onFound?.(value.trim());
            setChosen(usable.length===1?[usable[0].path]:[]);
            describe(found,controller.signal);
        }catch(failure){if(!controller.signal.aborted)setError(failure.message);}
        finally{if(active.current===controller)setBusy('');}
    }
    // Names and descriptions arrive after the list; they never hold it up. Large repositories go without.
    async function describe(found,signal){
        await Promise.all(found.plugins.filter(plugin=>plugin.icon||plugin.thumbnail).slice(0,40).map(async plugin=>{
            const file=plugin.files.find(item=>item.name==='settings.yml');
            const text=file&&await hosted.github.text(found,file.path,{signal});
            if(!text||signal.aborted)return;
            try{const details=readDetails(text);setAbout(old=>({...old,[plugin.path]:details}));}catch{}
        }));
    }
    async function open(){
        const controller=active.current=new AbortController();
        setBusy('import');setError('');
        try{
            const imported=await model.importRepository(scan,scan.plugins.filter(plugin=>chosen.includes(plugin.path)),controller.signal);
            onImported(imported);
        }catch(failure){if(!controller.signal.aborted)setError(failure.message);}
        finally{if(active.current===controller)setBusy('');}
    }
    function toggle(path){setChosen(old=>old.includes(path)?old.filter(item=>item!==path):[...old,path]);}
    const usable=scan?.plugins.filter(plugin=>!plugin.tooLarge)??[];
    const all=usable.length>0&&chosen.length===Math.min(usable.length,limit);
    const importing=busy==='import';
    useBusy(onBusy,importing);
    const pictures=Boolean(scan?.plugins.some(plugin=>plugin.icon||plugin.thumbnail));
    const image=path=>path?hosted.github.raw(scan,path):undefined;
    return <Dialog open fullWidth maxWidth={pictures?'md':'sm'} onClose={()=>{if(!importing)onClose();}} aria-labelledby="open-repository-title">
        <DialogTitle id="open-repository-title">Open from GitHub</DialogTitle>
        <DialogContent><Stack spacing={2}>
            <Box component="form" onSubmit={event=>{event.preventDefault();if(address.trim()&&!importing)find(address);}}>
                <Stack direction="row" spacing={1} sx={{alignItems:'flex-start',pt:0.75}}>
                    <TextField autoFocus fullWidth size="small" label="Repository" placeholder="owner/repository" value={address} disabled={importing}
                        onChange={event=>{setAddress(event.target.value);setError('');}} helperText="Paste a link to a public repository, folder or branch."
                        slotProps={{htmlInput:{spellCheck:false,autoCapitalize:'none',autoComplete:'off'}}}/>
                    <Button type="submit" variant={scan?'outlined':'contained'} disabled={!address.trim()||Boolean(busy)} startIcon={<Search size={16}/>} sx={{minHeight:40,flexShrink:0}}>Find plugins</Button>
                </Stack>
            </Box>
            {busy==='scan'&&<Stack role="status" direction="row" spacing={1} sx={{alignItems:'center'}}><CircularProgress size={18}/><Typography variant="body2">Looking for plugins…</Typography></Stack>}
            {error&&<Alert severity="error">{error}</Alert>}
            {scan&&!scan.plugins.length&&<Alert severity="info">{scan.liquid
                ?'This repository has '+scan.liquid+' Liquid plugin'+(scan.liquid===1?'':'s')+'. Lara Studio opens Blade plugins, which have a full.blade.php template.'
                :'No Blade plugins found here. Lara Studio looks for folders with a full.blade.php template.'}</Alert>}
            {scan&&scan.plugins.length>0&&<Box>
                <Stack direction="row" sx={{alignItems:'center',justifyContent:'space-between',minHeight:32}}>
                    <Typography variant="subtitle2" role="status">{scan.plugins.length} plugin{scan.plugins.length===1?'':'s'} in <Link href={hosted.github.url(scan)} target="_blank" rel="noreferrer">{scan.owner}/{scan.repo}</Link></Typography>
                    {usable.length>1&&<FormControlLabel sx={{mr:0}} slotProps={{typography:{variant:'body2'}}} label={usable.length>limit?'Select first '+limit:'Select all'} control={<Checkbox size="small" checked={all} indeterminate={!all&&chosen.length>0} disabled={importing} onChange={()=>setChosen(all?[]:usable.slice(0,limit).map(plugin=>plugin.path))}/>}/>}
                </Stack>
                {pictures?<Box className="studio-cards" role="group" aria-label="Plugins in this repository">
                    {scan.plugins.map(plugin=>{
                        const checked=chosen.includes(plugin.path),more=about[plugin.path];
                        return <PluginCard key={plugin.path} title={more?.title||plugin.name} description={more?.description} meta={details(plugin)} icon={image(plugin.icon)} thumbnail={image(plugin.thumbnail)}
                            checked={checked} disabled={importing||plugin.tooLarge||(!checked&&chosen.length>=limit)} onToggle={()=>toggle(plugin.path)}/>;
                    })}
                </Box>:<List dense disablePadding aria-label="Plugins in this repository" className="studio-repository-list">
                    {scan.plugins.map(plugin=>{
                        const checked=chosen.includes(plugin.path),id='repository-plugin-'+plugin.path;
                        return <ListItem key={plugin.path} disablePadding><ListItemButton dense disabled={importing||plugin.tooLarge||(!checked&&chosen.length>=limit)} onClick={()=>toggle(plugin.path)}>
                            <ListItemIcon sx={{minWidth:34}}><Checkbox edge="start" size="small" tabIndex={-1} checked={checked} slotProps={{input:{'aria-labelledby':id}}}/></ListItemIcon>
                            <ListItemText id={id} primary={plugin.name} secondary={<>{plugin.path&&plugin.path!==plugin.name&&<>{plugin.path}<br/></>}{details(plugin)}</>} slotProps={{secondary:{sx:{overflowWrap:'anywhere'}}}}/>
                        </ListItemButton></ListItem>;
                    })}
                </List>}
                {scan.truncated&&<Typography variant="caption" color="text.secondary">This repository is very large, so some folders may be missing. Paste a link to the plugin’s folder instead.</Typography>}
                {scan.liquid>0&&<Typography variant="caption" color="text.secondary" component="p">{scan.liquid} Liquid plugin{scan.liquid===1?' is':'s are'} not listed.</Typography>}
            </Box>}
            <Typography variant="caption" color="text.secondary">Plugins are copied into this workspace. Your changes stay here and are never sent to GitHub. Templates contain code, so open repositories you trust.</Typography>
        </Stack></DialogContent>
        <DialogActions>
            <Button onClick={onClose} disabled={importing}>Cancel</Button>
            <Button variant="contained" disabled={!chosen.length||Boolean(busy)} startIcon={importing?<CircularProgress size={14} color="inherit"/>:<Download size={16}/>} onClick={open}>{importing?'Opening…':chosen.length>1?'Open '+chosen.length+' plugins':'Open plugin'}</Button>
        </DialogActions>
    </Dialog>;
}
