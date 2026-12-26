import {useEffect,useRef,useState} from 'react';
import {Alert,Box,Button,Chip,CircularProgress,Dialog,DialogActions,DialogContent,DialogTitle,Link,Stack,TextField,Typography} from '@mui/material';
import {Download,RefreshCw} from 'lucide-react';
import {hosted} from './transport';
import {PluginCard} from './plugin-card';
import {useBusy} from './use-navigation';
import {filterGallery} from './plugin-details.mjs';

/** Browse the shared plugin repository. Nothing is added until the person chooses. */
export function Gallery({model,catalog,onImported,onClose,onBusy}){
    const [gallery,setGallery]=useState(null);
    const [chosen,setChosen]=useState([]);
    const [query,setQuery]=useState('');
    const [category,setCategory]=useState('');
    const [busy,setBusy]=useState('');
    const [error,setError]=useState('');
    const active=useRef(null);
    const limit=hosted.github.maxSelection;
    useEffect(()=>{load();return()=>active.current?.abort();},[]);

    async function run(name,action){
        active.current?.abort();
        const controller=active.current=new AbortController();
        setBusy(name);setError('');
        try{await action(controller.signal);}catch(failure){if(!controller.signal.aborted)setError(failure.message);}
        finally{if(active.current===controller)setBusy('');}
    }
    const load=()=>run('load',async signal=>{const found=await hosted.github.gallery({signal});if(!signal.aborted)setGallery(found);});
    const add=()=>run('import',async signal=>onImported(await model.importRepository(gallery,gallery.plugins.filter(plugin=>chosen.includes(plugin.path)),signal)));
    const toggle=path=>setChosen(old=>old.includes(path)?old.filter(item=>item!==path):[...old,path]);
    const importing=busy==='import';
    useBusy(onBusy,importing);
    const added=new Set(catalog.map(plugin=>model.sources[plugin.key]).filter(source=>source&&source.owner===gallery?.owner&&source.repo===gallery?.repo).map(source=>source.path));
    const categories=[...new Set(gallery?.plugins.flatMap(plugin=>plugin.categories)??[])].sort();
    const shown=filterGallery(gallery?.plugins??[],query,category);
    const image=path=>path?hosted.github.raw(gallery,path):undefined;
    return <Dialog open fullWidth maxWidth="md" onClose={()=>{if(!importing)onClose();}} aria-labelledby="gallery-title">
        <DialogTitle id="gallery-title">Plugin gallery</DialogTitle>
        <DialogContent><Stack spacing={2}>
            {gallery&&<Stack spacing={1} sx={{pt:0.75}}>
                <TextField autoFocus size="small" fullWidth label="Search plugins" value={query} disabled={importing} onChange={event=>setQuery(event.target.value)}/>
                {categories.length>1&&<Stack direction="row" useFlexGap spacing={0.75} sx={{flexWrap:'wrap'}} role="group" aria-label="Category">
                    {['',...categories].map(name=><Chip key={name||'all'} size="small" label={name?name[0].toUpperCase()+name.slice(1):'All'} color={category===name?'primary':'default'} variant={category===name?'filled':'outlined'} aria-pressed={category===name} onClick={()=>setCategory(name)}/>)}
                </Stack>}
            </Stack>}
            {busy==='load'&&<Stack role="status" direction="row" spacing={1} sx={{alignItems:'center'}}><CircularProgress size={18}/><Typography variant="body2">Loading the gallery…</Typography></Stack>}
            {error&&<Alert severity="error" action={!gallery&&<Button color="inherit" size="small" startIcon={<RefreshCw size={14}/>} onClick={load}>Retry</Button>}>{error}</Alert>}
            {gallery&&<Box className="studio-cards" role="group" aria-label="Plugins">
                {shown.map(plugin=>{
                    const checked=chosen.includes(plugin.path);
                    return <PluginCard key={plugin.path} title={plugin.title} description={plugin.description} meta={plugin.author&&'By '+plugin.author} icon={image(plugin.icon)} thumbnail={image(plugin.thumbnail)}
                        checked={checked} added={added.has(plugin.path)} disabled={importing||(!checked&&chosen.length>=limit)} onToggle={()=>toggle(plugin.path)}/>;
                })}
            </Box>}
            {gallery&&!shown.length&&<Typography role="status" variant="body2" color="text.secondary">No plugins match. Try another word or category.</Typography>}
            <Typography variant="caption" color="text.secondary">Plugins are copied into this workspace and are yours to change. Templates contain code, so import plugins you trust. <Link href={hosted.github.galleryUrl} target="_blank" rel="noreferrer">Add your own plugin</Link></Typography>
        </Stack></DialogContent>
        <DialogActions>
            <Button onClick={onClose} disabled={importing}>Cancel</Button>
            <Button variant="contained" disabled={!chosen.length||Boolean(busy)} startIcon={importing?<CircularProgress size={14} color="inherit"/>:<Download size={16}/>} onClick={add}>{importing?'Importing…':chosen.length>1?'Import '+chosen.length+' plugins':'Import plugin'}</Button>
        </DialogActions>
    </Dialog>;
}
