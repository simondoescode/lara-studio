import {useEffect,useState} from 'react';
import {Alert,Box,Button,ButtonBase,Dialog,DialogContent,IconButton,Stack,Typography} from '@mui/material';
import {BookOpen,FolderOpen,Github,LayoutGrid,ListChecks,Plus,Upload,X} from 'lucide-react';
import {StudioMark} from './studio-shell';
import {PluginBadge} from './plugin-badge';
import {version} from './release.mjs';
import {hosted} from './transport';
import {suggestPlugins} from './plugin-details.mjs';
import {useBusy} from './use-navigation';

function Action({Icon,title,description,onClick,disabled,primary}){
    return <ButtonBase className={'studio-start-action'+(primary?' is-primary':'')} aria-label={title} aria-describedby={'start-'+title.replaceAll(' ','-')} onClick={onClick} disabled={disabled}>
        <Icon size={20} aria-hidden="true"/>
        <Box><Typography component="span" variant="body2" sx={{fontWeight:600,display:'block'}}>{title}</Typography><Typography id={'start-'+title.replaceAll(' ','-')} component="span" variant="caption" color="text.secondary" sx={{display:'block'}}>{description}</Typography></Box>
    </ButtonBase>;
}
export function Welcome({catalog,active,sources,canManage,isHosted,single,onOpenPlugin,onGalleryPlugin,onCreate,onGallery,onRepository,onImport,onOpenFolder,onRecentFolder,onChecklist,onClose,onBusy}){
    const [gallery,setGallery]=useState(null),[offline,setOffline]=useState(false);
    const [importing,setImporting]=useState(''),[error,setError]=useState('');
    const [folders,setFolders]=useState([]);
    useEffect(()=>{hosted?.readFolders?.().then(setFolders).catch(()=>{});},[]);
    const browsable=isHosted&&canManage&&!single;
    useEffect(()=>{
        if(!browsable)return;
        const controller=new AbortController();
        hosted.github.gallery({signal:controller.signal}).then(setGallery).catch(()=>{if(!controller.signal.aborted)setOffline(true);});
        return()=>controller.abort();
    },[browsable]);
    useBusy(onBusy,Boolean(importing));
    async function install(plugin){setImporting(plugin.path);setError('');try{await onGalleryPlugin(gallery,plugin);}catch(e){setError(e.message);setImporting('');}}
    async function folder(action){setError('');try{await action();}catch(e){if(e.name!=='AbortError')setError(e.message);}}
    const suggested=gallery?suggestPlugins(gallery,catalog.map(plugin=>sources[plugin.key])):[];
    const item=(key,title,description,onClick,{icon,image,...props}={})=><ButtonBase key={key} className="studio-start-item" onClick={onClick} {...props}>{image?<img src={image} alt="" width={26} height={26} className="studio-plugin-icon"/>:<PluginBadge name={title} icon={icon} size={26}/>}<Box sx={{minWidth:0}}><Typography component="span" variant="body2" noWrap sx={{display:'block'}}>{title}</Typography>{description&&<Typography component="span" variant="caption" color="text.secondary" sx={{display:'block'}}>{description}</Typography>}</Box></ButtonBase>;
    return <Dialog open fullWidth maxWidth="md" onClose={onClose} aria-labelledby="welcome-title">
        <DialogContent className="studio-start">
            <Stack direction="row" spacing={1.5} sx={{alignItems:'center'}}>
                <StudioMark size={38}/>
                <Box sx={{flex:1,minWidth:0}}><Typography id="welcome-title" variant="h5" component="h2" sx={{fontWeight:600}}>Build better e-ink plugins</Typography><Typography variant="body2" color="text.secondary">Write Blade, see it on the display, and export it to LaraPaper.</Typography></Box>
                <IconButton aria-label="Close start screen" onClick={onClose} sx={{alignSelf:'flex-start'}}><X size={18}/></IconButton>
            </Stack>
            <Box className="studio-start-columns">
                <Box component="section" aria-labelledby="start-heading">
                    <Typography id="start-heading" variant="subtitle2" component="h3">Start</Typography>
                    <Action Icon={Plus} title="New plugin" description="Pick a starter template and make it yours" primary onClick={onCreate} disabled={!canManage}/>
                    {isHosted&&<Action Icon={LayoutGrid} title="Plugin gallery" description="Browse ready-made plugins and import the ones you like" onClick={onGallery} disabled={single}/>}
                    {isHosted&&<Action Icon={Github} title="Open from GitHub" description="Paste a link to any public repository" onClick={onRepository} disabled={single}/>}
                    {isHosted&&<Action Icon={Upload} title="Import ZIP" description="A LaraPaper recipe or a workspace backup" onClick={onImport} disabled={single}/>}
                    {isHosted&&<Action Icon={FolderOpen} title="Open folder" description={hosted.canOpenFolder?'Edit files on this computer and save in place':'Needs Chrome or Edge on a computer'} onClick={()=>folder(()=>onOpenFolder())} disabled={!hosted.canOpenFolder}/>}
                    {folders.length>0&&<Box sx={{mt:1}}><Typography variant="caption" color="text.secondary">Recent folders</Typography>{folders.slice(0,3).map(entry=><Button key={entry.id} size="small" sx={{display:'flex'}} startIcon={<FolderOpen size={14}/>} onClick={()=>folder(()=>onRecentFolder(entry))}>{entry.name}</Button>)}</Box>}
                </Box>
                <Box component="section" aria-labelledby="learn-heading">
                    <Typography id="learn-heading" variant="subtitle2" component="h3">{browsable?'Try one from the gallery':'In this workspace'}</Typography>
                    {browsable&&<>
                        {suggested.map(plugin=>item(plugin.path,plugin.title,importing===plugin.path?'Importing…':plugin.description,()=>install(plugin),{image:plugin.icon&&hosted.github.raw(gallery,plugin.icon),disabled:Boolean(importing)}))}
                        {!gallery&&<Typography role="status" variant="body2" color="text.secondary" sx={{px:1,py:0.75}}>{offline?'The gallery needs a connection. You can still start from a template with New plugin.':'Loading the gallery…'}</Typography>}
                        {gallery&&<Button size="small" startIcon={<LayoutGrid size={14}/>} onClick={onGallery} disabled={Boolean(importing)}>See all {gallery.plugins.length} plugins</Button>}
                    </>}
                    {catalog.length>0?<>{browsable&&<Typography variant="subtitle2" component="h3" sx={{mt:1.5}}>In this workspace</Typography>}
                        <Box className="studio-start-plugins">{catalog.map(plugin=>item(plugin.key,plugin.label,plugin.key===active?'Open now':sources[plugin.key]?sources[plugin.key].owner+'/'+sources[plugin.key].repo:null,()=>{onOpenPlugin(plugin);onClose();},{icon:plugin.icon}))}</Box></>
                        :!browsable&&<Typography variant="body2" color="text.secondary">No plugins yet.</Typography>}
                </Box>
            </Box>
            {error&&<Alert severity="error">{error}</Alert>}
            <Stack className="studio-start-footer" direction="row" useFlexGap spacing={1} sx={{alignItems:'center',flexWrap:'wrap'}}>
                <Button size="small" startIcon={<ListChecks size={16}/>} onClick={onChecklist}>Guide me through it</Button>
                <Button size="small" component="a" href="https://github.com/simondoescode/lara-studio/blob/main/docs/getting-started.md" target="_blank" rel="noreferrer" startIcon={<BookOpen size={16}/>}>Read the guide</Button>
                <Typography variant="caption" color="text.secondary" sx={{flex:'1 1 260px'}}>{isHosted?'Everything stays in this browser. Back up your workspace before clearing site data, and open only templates you trust.':'Saves change the files in this checkout. Open only templates you trust.'} · v{version}</Typography>
                <Button onClick={onClose}>Skip</Button>
            </Stack>
        </DialogContent>
    </Dialog>;
}
