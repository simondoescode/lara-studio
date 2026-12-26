import { useRef, useState } from 'react';
import { Plus, ChevronLeft, X, Menu as MenuIcon, EllipsisVertical, FolderOpen, FolderPlus, Folder, Upload, Download, Archive, RefreshCw, FolderClosed, Pencil, Copy, Trash2, ChevronDown, FileCode, Braces, Settings2, Layers, FileJson, Github, Link2, ExternalLink, Save, Image, LayoutGrid } from 'lucide-react';
import {
    Alert, Badge, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Divider, Drawer,
    FormControl, FormControlLabel, FormLabel, IconButton, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem,
    Radio, RadioGroup, Stack, Tabs, Tab, TextField, Tooltip, Typography,
} from '@mui/material';
import { explorerFiles } from './studio.mjs';
import { hosted, isHosted } from './transport';
import { PluginBadge } from './plugin-badge';
import { IconPicker } from './icon-picker';
import { pluginIcons, starterIcons } from './plugin-icons.mjs';
import { iconTile, toBase64 } from './plugin-details.mjs';
import { StarterGallery } from './starter-gallery';
import { sourceLabel } from './onboarding.mjs';
import { useBusy } from './use-navigation';

const drawerWidth = 300;

export function SidebarToggle({ open, docked, onClick }) {
    const label = !open ? 'Open plugins' : docked ? 'Collapse plugins' : 'Close plugins';
    return <Tooltip title={label}>
        <IconButton aria-label={label} aria-expanded={open}
            aria-controls={open || docked ? 'plugin-sidebar' : undefined} onClick={onClick}>
            {!open ? <MenuIcon size={20} aria-hidden="true" /> : docked ? <ChevronLeft size={20} aria-hidden="true" /> : <X size={20} aria-hidden="true" />}
        </IconButton>
    </Tooltip>;
}

export function ImportDialog({ model, onImported, onClose, onBusy }) {
    const [pending, setPending] = useState(false);
    useBusy(onBusy, pending);
    const [error, setError] = useState('');
    async function choose(event) {
        const [file] = event.target.files;
        event.target.value = '';
        if (!file) return;
        setPending(true);
        setError('');
        try {
            onImported(await model.importZip(file));
        } catch (failure) {
            setError(failure.message);
        } finally {
            setPending(false);
        }
    }
    return <Dialog open onClose={() => { if (!pending) onClose(); }}
        aria-labelledby="import-zip-title" aria-describedby="import-zip-description" fullWidth maxWidth="xs">
        <DialogTitle id="import-zip-title">Import ZIP</DialogTitle>
        <DialogContent>
            <Stack spacing={2}>
                <DialogContentText id="import-zip-description">
                    Add a LaraPaper Blade recipe, a repository download or a workspace backup. You can also drop a ZIP anywhere in the window. Import templates you trust.
                </DialogContentText>
                {error && <Alert severity="error">{error}</Alert>}
            </Stack>
        </DialogContent>
        <DialogActions>
            <Button onClick={onClose} disabled={pending}>Cancel</Button>
            <Button component="label" variant="contained" disabled={pending} startIcon={<Upload size={16} aria-hidden="true" />}>{pending ? 'Importing…' : 'Choose ZIP'}
                <input type="file" accept=".zip,application/zip" aria-label="ZIP archive" hidden onChange={choose} />
            </Button>
        </DialogActions>
    </Dialog>;
}

export function WorkspaceMenu({ model, onGallery, onRepository, onImport, onSaveAll, onSettings, onStart, onReload }) {
    const [anchor, setAnchor] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [recent, setRecent] = useState([]);

    async function run(action) {
        setAnchor(null);
        setPending(true);
        setError('');
        try {
            await action();
        } catch (failure) {
            if (failure.name !== 'AbortError') setError(failure.message);
        } finally {
            setPending(false);
        }
    }

    const unsaved = Object.keys(model.drafts).length;
    const single = Boolean(hosted?.activeFolder?.single);
    const entry = (Icon, label, action, disabled = false) => <MenuItem disabled={disabled} onClick={() => { setAnchor(null); action(); }}><ListItemIcon><Icon size={18} aria-hidden="true" /></ListItemIcon>{label}</MenuItem>;
    return <Box sx={{ ml: 'auto', flexShrink: 0 }}>
        <Button size="small" startIcon={<Folder size={16} aria-hidden="true" />} endIcon={<EllipsisVertical size={20} aria-hidden="true" />} disabled={pending}
            aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={event => {
                setAnchor(event.currentTarget);
                hosted?.readFolders?.().then(setRecent).catch(() => setRecent([]));
            }}>
            {pending ? 'Working…' : hosted?.activeFolder ? hosted.activeFolder.name : 'Workspace'}
        </Button>
        <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
            {entry(LayoutGrid, 'Plugin gallery', onGallery, single)}
            {entry(Github, 'Open from GitHub', onRepository, single)}
            {entry(Upload, 'Import ZIP', onImport, single)}
            <Divider />
            <MenuItem disabled={!hosted?.canOpenFolder} onClick={() => run(() => model.switchFolder(() => hosted.openFolder()))}><ListItemIcon><FolderOpen size={18} aria-hidden="true" /></ListItemIcon>Open folder</MenuItem>
            <MenuItem disabled={!hosted?.canOpenFolder} onClick={() => run(() => model.switchFolder(() => hosted.openFolder(null, true)))}><ListItemIcon><FolderPlus size={18} aria-hidden="true" /></ListItemIcon>Create workspace folder</MenuItem>
            {recent.length > 0 && <MenuItem disabled>Recent folders</MenuItem>}
            {recent.map(item => <MenuItem key={item.id} sx={{ pl: 4 }}
                onClick={() => run(() => model.switchFolder(() => hosted.openFolder(item)))}><ListItemIcon><Folder size={18} aria-hidden="true" /></ListItemIcon>{item.name}</MenuItem>)}
            <Divider />
            {entry(Save, unsaved ? 'Save all (' + unsaved + ')' : 'Save all', onSaveAll, !unsaved)}
            <MenuItem onClick={() => run(model.backupWorkspace)}><ListItemIcon><Archive size={18} aria-hidden="true" /></ListItemIcon>Back up workspace</MenuItem>
            {hosted?.activeFolder && <Divider />}
            {hosted?.activeFolder && <MenuItem onClick={() => run(model.reloadFolder)}><ListItemIcon><RefreshCw size={18} aria-hidden="true" /></ListItemIcon>Reload from disk</MenuItem>}
            {hosted?.activeFolder && <MenuItem onClick={() => run(() => model.switchFolder(hosted.closeFolder))}><ListItemIcon><FolderClosed size={18} aria-hidden="true" /></ListItemIcon>Close folder</MenuItem>}
            {!hosted?.canOpenFolder && <MenuItem disabled>Folder access unavailable in this browser</MenuItem>}
            <Divider />
            {entry(FileCode, 'Start screen', onStart)}
            {entry(Settings2, 'Studio settings', onSettings)}
            {entry(RefreshCw, 'Reload app', onReload)}
        </Menu>
        <Dialog open={Boolean(error)} onClose={() => setError('')} aria-labelledby="workspace-error-title" fullWidth maxWidth="xs">
            <DialogTitle id="workspace-error-title">Workspace</DialogTitle>
            <DialogContent><Alert severity="error">{error}</Alert></DialogContent>
            <DialogActions><Button startIcon={<X size={16} aria-hidden="true" />} onClick={() => setError('')}>Close</Button></DialogActions>
        </Dialog>
    </Box>;
}

function PluginList({ expanded, sources, onGallery, onRepository, onImport, onShare, catalog, canManage, active, drafts, onOpen, onManage,view,activeSection,activeFile,onOpenFile }) {
    const [menu, setMenu] = useState(null);
    const [expandedPlugins,setExpandedPlugins]=useState({});
    const [fixtureFolders,setFixtureFolders]=useState({});
    const ids = Object.keys(drafts);
    const source = menu && hosted?.github ? sources?.[menu.plugin.key] : null;

    function choose(mode) {
        const plugin = menu.plugin;
        setMenu(null);
        onManage(mode, plugin);
    }

    return <>
        {expanded && <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, px: 2, pt: 1 }}>
            <Typography variant="caption" component="h2" sx={{fontWeight:700}}>PLUGINS</Typography>
            {canManage && <Stack direction="row" sx={{ alignItems: 'center' }}>
                {onGallery && <Tooltip title="Plugin gallery"><IconButton size="small" aria-label="Plugin gallery" onClick={onGallery}><LayoutGrid size={16} aria-hidden="true" /></IconButton></Tooltip>}
                {onRepository && <Tooltip title="Open from GitHub"><IconButton size="small" aria-label="Open from GitHub" onClick={() => onRepository()}><Github size={16} aria-hidden="true" /></IconButton></Tooltip>}
                {onImport && <Tooltip title="Import ZIP"><IconButton size="small" aria-label="Import ZIP" onClick={onImport}><Upload size={16} aria-hidden="true" /></IconButton></Tooltip>}
                <Button size="small" startIcon={<Plus size={16} aria-hidden="true" />} onClick={() => onManage('create')}>New plugin</Button>
            </Stack>}
        </Stack>}
        <List aria-label="Plugins" sx={{ px: expanded ? 0 : 0.5 }}>
            {catalog.map(plugin => {
                const unsaved = ids.some(id => id.startsWith(plugin.key + '/'));
                const selected = active === plugin.key;
                const unfolded=expandedPlugins[plugin.key]??selected;
                const files=plugin.files??explorerFiles(view,plugin);
                const fixtures=files.filter(file=>file.kind==='data');
                const showFixtures=fixtureFolders[plugin.key]??true;
                function renderFile(file){const Icon=({blade:FileCode,data:Braces,settings:Settings2,shared:Layers,transform:FileJson})[file.kind]??FileCode;return <ListItemButton key={file.id} selected={activeFile===file.id} aria-label={'Open '+file.name} title={file.id} onClick={()=>onOpenFile(file)} sx={{pl:file.kind==='data'?5:3.5,pr:1,py:0.25,minHeight:28,gap:0.75}}><Icon size={15} className={'studio-file-icon file-'+file.kind}/><Typography variant="caption" noWrap sx={{flex:1}}>{file.name}</Typography>{drafts[file.id]&&<Typography component="span" color="primary" aria-label="Unsaved">●</Typography>}</ListItemButton>;}
                return <Box key={plugin.key}><ListItem disablePadding secondaryAction={expanded &&
                    <IconButton edge="end" aria-label={'Actions for ' + plugin.label} aria-haspopup="menu"
                        aria-expanded={menu?.plugin.key === plugin.key} onClick={event => setMenu({ anchor: event.currentTarget, plugin })}>
                        <EllipsisVertical size={20} aria-hidden="true" />
                    </IconButton>}>
                    <Tooltip title={expanded ? '' : plugin.label + (unsaved ? ' · Unsaved draft' : '')} placement="right" describeChild>
                        <ListItemButton selected={selected} aria-current={selected ? 'true' : undefined}
                            aria-label={expanded ? undefined : plugin.label}
                            onClick={() => expanded?setExpandedPlugins(old=>({...old,[plugin.key]:!unfolded})):onOpen(plugin)}
                            aria-expanded={expanded?unfolded:undefined} onContextMenu={event=>{if(expanded){event.preventDefault();setMenu({anchor:event.currentTarget,plugin});}}}
                            sx={expanded ? { gap: 0.75, minHeight: 30, py:0.25 } : { justifyContent: 'center', px: 0, minHeight: 44, borderRadius: 1.5 }}>
                            <Badge variant="dot" color="warning" invisible={expanded || !unsaved}
                                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
                                {expanded?(unfolded?<ChevronDown size={16}/>:<FolderClosed size={16}/>):<PluginBadge name={plugin.label} icon={plugin.icon} />}
                            </Badge>
                            {expanded && plugin.icon && <PluginBadge name={plugin.label} icon={plugin.icon} size={18} />}
                            {expanded && <ListItemText primary={plugin.label} secondary={unsaved?'Unsaved draft':sources?.[plugin.key]?sourceLabel(sources[plugin.key]):undefined}
                                slotProps={{ primary: { sx: { fontWeight: selected ? 600 : undefined } } }}
                                sx={{ overflowWrap: 'anywhere', '& .MuiListItemText-primary':{fontSize:'0.78rem'} }} />}
                        </ListItemButton>
                    </Tooltip>
                </ListItem>
                {expanded&&unfolded&&<Box role="group" aria-label={plugin.label+' files'}>{files.filter(file=>file.kind!=='data').map(renderFile)}{fixtures.length>0&&<><ListItemButton aria-expanded={showFixtures} onClick={()=>setFixtureFolders(old=>({...old,[plugin.key]:!showFixtures}))} sx={{pl:3.5,minHeight:28,py:0.25,gap:0.75}}>{showFixtures?<ChevronDown size={15}/>:<FolderClosed size={15}/>}<Typography variant="caption">fixtures</Typography></ListItemButton>{showFixtures&&fixtures.map(renderFile)}</>}</Box>}

                </Box>;
            })}
        </List>
        <Menu anchorEl={menu?.anchor ?? null} open={Boolean(menu)} onClose={() => setMenu(null)}>
            {canManage && <MenuItem onClick={() => choose('rename')}><ListItemIcon><Pencil size={18} aria-hidden="true" /></ListItemIcon>Rename</MenuItem>}
            <MenuItem onClick={() => choose('details')}><ListItemIcon><Image size={18} aria-hidden="true" /></ListItemIcon>Icon and details</MenuItem>
            {canManage && <MenuItem onClick={() => choose('duplicate')}><ListItemIcon><Copy size={18} aria-hidden="true" /></ListItemIcon>Duplicate</MenuItem>}
            <MenuItem onClick={() => choose('export')}><ListItemIcon><Download size={18} aria-hidden="true" /></ListItemIcon>Export ZIP</MenuItem>
            {source && <Divider />}
            {source && <MenuItem component="a" href={hosted.github.url(source)} target="_blank" rel="noreferrer" onClick={() => setMenu(null)}><ListItemIcon><ExternalLink size={18} aria-hidden="true" /></ListItemIcon>View on GitHub</MenuItem>}
            {source && <MenuItem onClick={() => { setMenu(null); onShare(source); }}><ListItemIcon><Link2 size={18} aria-hidden="true" /></ListItemIcon>Copy share link</MenuItem>}
            {source && onRepository && <MenuItem onClick={() => { setMenu(null); onRepository(hosted.github.url(source)); }}><ListItemIcon><Github size={18} aria-hidden="true" /></ListItemIcon>Get a fresh copy</MenuItem>}
            {source && canManage && <Divider />}
            {canManage && <MenuItem onClick={() => choose('delete')} sx={{ color: 'error.main' }}><ListItemIcon><Trash2 size={18} aria-hidden="true" /></ListItemIcon>Delete</MenuItem>}
        </Menu>
    </>;
}

export function PluginSidebar({ open, docked, onClose, onToggle, footer, sidebarView='explorer',onSelectView,buildTool='components',onSelectBuildTool,hasView,toolContent,...props }) {
    const width = docked && !open ? 0 : drawerWidth;
    return <Drawer variant={docked ? 'permanent' : 'temporary'} ModalProps={{keepMounted:true}} open={open} onClose={onClose}
        sx={docked ? { width, flexShrink: 0 } : undefined}
        slotProps={{ paper: {
            id: 'plugin-sidebar', component: 'aside', 'aria-label': 'Studio sidebar',
            sx: { width, maxWidth:'calc(100vw - 24px)', height: '100%', overflow: 'hidden', bgcolor: 'workspace.sidebar', ...(docked && { position: 'relative', visibility:open?'visible':'hidden',border:open?undefined:0 }) },
        } }}>
        <Stack direction="row" sx={{
            minHeight: 40, alignItems: 'center', justifyContent: open ? 'space-between' : 'center',
            px: open ? 1.5 : 0, gap: 1,
        }}>
            {open && <Typography variant="subtitle1" component="div" noWrap sx={{fontWeight:600}}><span className="studio-explorer-label">{({explorer:'FILES',search:'SEARCH',build:'BUILD'})[sidebarView]}</span></Typography>}
            <SidebarToggle open={open} docked={docked} onClick={onToggle} />
        </Stack>
        {!docked&&open&&<TextField select size="small" label="Sidebar view" value={sidebarView} onChange={e=>onSelectView(e.target.value)} sx={{mx:1,mb:1}}>{[['explorer','Files'],['search','Search'],['build','Build']].map(([value,label])=><MenuItem key={value} value={value} disabled={value!=='explorer'&&!hasView}>{label}</MenuItem>)}</TextField>}
        {open&&sidebarView==='build'&&<Tabs value={buildTool} onChange={(_,value)=>onSelectBuildTool(value)} variant="fullWidth" aria-label="Build tools" sx={{minHeight:36,borderBottom:1,borderColor:'divider','& .MuiTab-root':{minHeight:36,px:0.5,fontSize:'0.72rem'}}}>
            <Tab value="components" label="Components" />
            <Tab value="assets" label="Assets" />
            <Tab value="data" label="Data" />
        </Tabs>}
        <Divider />
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'thin' }}>
            <Box hidden={sidebarView!=='explorer'}>{(open || docked) && <PluginList expanded={open} {...props} />}</Box>
            <Box hidden={sidebarView==='explorer'}>{toolContent}</Box>
        </Box>
        {open && sidebarView==='explorer' && footer}
    </Drawer>;
}

function folderName(name) {
    return name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function PluginDialog({ operation, onClose, onGallery, onStateCreated, onDone, onBusy, model }) {
    const { mode, plugin, fixtureContent } = operation;
    const stateMode = ['create-state','rename-state','delete-state'].includes(mode);
    const currentState = stateMode ? plugin.states.find(state => state.sample === model.workspace.view?.sample) : null;
    const [starter, setStarter] = useState('blank');
    // Until someone picks an icon, it follows the starter.
    const [pickedIcon, setPickedIcon] = useState(null);
    const [pickingIcon, setPickingIcon] = useState(false);
    const iconPreview = useRef(null);
    const iconName = pickedIcon ?? starterIcons[starter];
    const NewIcon = pluginIcons.find(([name]) => name === iconName)[2];
    const [provided, setProvided] = useState(fixtureContent ?? '');
    const [fileError, setFileError] = useState('');
    const duplicating = mode === 'duplicate';
    const exporting = mode === 'export';
    const [name, setName] = useState(() => duplicating ? plugin.label.slice(0, 59).trimEnd() + ' Copy'
        : mode === 'rename' ? plugin.label : mode === 'rename-state' ? currentState?.label ?? '' : fixtureContent ? 'Transform output' : '');
    const [pending, setPending] = useState(false);
    useBusy(onBusy, pending);
    const [error, setError] = useState('');
    const [startFrom, setStartFrom] = useState(fixtureContent ? 'provided' : 'saved');
    const slug = folderName(name);
    const deleting = mode === 'delete' || mode === 'delete-state';
    const addingState = mode === 'create-state';
    const selectedState = addingState ? plugin.states.find(state => state.sample === model.workspace.view?.sample) : null;
    const unsaved = plugin && Object.keys(model.drafts).some(id => id.startsWith(plugin.key + '/'));
    const label = plugin?.label;
    const [title, submitLabel, description] = {
        create: ['New plugin', 'Create plugin', 'Each starter comes with a Blade template, sample data, a transform and settings.'],
        rename: ['Rename ' + label, 'Rename plugin', 'Renaming moves the plugin’s folder and keeps its files and drafts.'],
        duplicate: ['Duplicate ' + label, 'Duplicate plugin', 'Make a copy of the saved plugin folder, including all sample states.'],
        export: ['Export ' + label, 'Download ZIP', 'Download the templates, settings, transform and samples as a recipe ZIP, ready to import into LaraPaper.'],
        delete: ['Delete ' + label + '?', 'Delete plugin', isHosted
            ? 'This removes the plugin and all its saved files from this browser.'
            : 'This removes plugins/' + plugin?.key + '/ and all its files from the local checkout.'],
        'create-state': ['Add state', 'Create state', 'Create a sample JSON fixture for ' + label + '.'],
        'rename-state': ['Rename state', 'Rename state', 'Rename the selected fixture and retain its draft and version history.'],
        'delete-state': ['Delete state?', 'Delete state', 'Permanently remove the selected fixture, its draft and version history.'],
    }[mode];
    const ActionIcon = { create: Plus, rename: Pencil, duplicate: Copy, export: Download, delete: Trash2, 'create-state': Plus, 'rename-state': Pencil, 'delete-state': Trash2 }[mode];
    const needsName = !deleting && !exporting;
    const valid = !needsName || (slug.length > 0 && slug.length <= 64 && (mode !== 'rename' || slug !== plugin?.key) && (mode !== 'rename-state' || slug !== currentState?.sample.split('/')[1]));

    async function submit(event, saveFirst = exporting && unsaved) {
        event.preventDefault();
        if (!valid || pending) return;
        setPending(true);
        setError('');
        try {
            const fromState = startFrom === 'saved' ? selectedState?.sample.split('/')[1] : undefined;
            if (exporting) {
                if (saveFirst) {
                    const { failed } = await model.saveAll(plugin.key);
                    if (failed.length) throw new Error('Could not save ' + failed.map(id => id.slice(plugin.key.length + 1)).join(', ') + '. Open the file to see why, or export the saved version.');
                }
                await model.exportPlugin(plugin.key);
            }
            else {
                let content;
                if (addingState && startFrom === 'provided') {
                    const value = JSON.parse(provided);
                    if (value === null || typeof value !== 'object') throw new Error('Sample JSON must be an object or array.');
                    content = JSON.stringify(value,null,2)+'\n';
                }
                if (addingState && startFrom === 'draft') {
                    const file = model.workspace.view.sections.find(section=>section.key==='data')?.files[0];
                    content = model.drafts[file?.id]?.text ?? file?.text;
                }
                await model.manage(mode, plugin?.key, needsName ? slug : undefined, fromState, {starter,content,
                    icon: mode === 'create' ? toBase64(new TextEncoder().encode(iconTile(iconPreview.current.querySelector('svg').innerHTML))) : undefined});
            }
            if (addingState) onStateCreated();
            onClose();
            onDone?.(mode, name.trim() || label);
        } catch (failure) {
            setError(failure.message);
        } finally {
            setPending(false);
        }
    }

    return <Dialog open onClose={() => { if (!pending) onClose(); }} fullWidth maxWidth={mode === 'create' ? 'sm' : 'xs'}
        aria-labelledby="plugin-dialog-title" aria-describedby="plugin-dialog-note">
        <Box component="form" onSubmit={submit}>
            <DialogTitle id="plugin-dialog-title">{title}</DialogTitle>
            <DialogContent>
                <Stack spacing={2}>
                    <DialogContentText id="plugin-dialog-note">
                        {description}
                        {unsaved && deleting && ' Unsaved drafts for this plugin will also be discarded.'}
                        {unsaved && duplicating && ' Save any drafts you want to include before continuing.'}
                        {unsaved && exporting && ' This plugin has unsaved drafts, which will be saved first.'}
                    </DialogContentText>
                    {needsName && <TextField label={stateMode ? 'State name' : 'Plugin name'} value={name} autoFocus fullWidth required size="small" disabled={pending}
                        slotProps={{ htmlInput: { maxLength: 100 } }}
                        helperText={slug ? (stateMode ? 'fixtures/' + slug + '.json' : 'plugins/' + slug + '/') : undefined}
                        onChange={event => { setName(event.target.value); setError(''); }} />}
                    {mode === 'create' && <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                        <Box ref={iconPreview} className="studio-new-icon" aria-hidden="true"><NewIcon size={22} /></Box>
                        <Typography variant="body2" sx={{ flex: 1 }}>Icon: {iconName}</Typography>
                        <Button size="small" disabled={pending} aria-expanded={pickingIcon} onClick={() => setPickingIcon(!pickingIcon)}>{pickingIcon ? 'Done' : 'Change icon'}</Button>
                    </Stack>}
                    {mode === 'create' && pickingIcon && <IconPicker selected={iconName} disabled={pending} onPick={setPickedIcon} />}
                    {mode === 'create' && <StarterGallery value={starter} onChange={setStarter} disabled={pending} />}
                    {mode === 'create' && onGallery && <Button size="small" disabled={pending} startIcon={<LayoutGrid size={16} aria-hidden="true" />} onClick={onGallery} sx={{ alignSelf: 'flex-start' }}>Start from a gallery plugin instead</Button>}
                    {addingState && selectedState && <FormControl disabled={pending}>
                        <FormLabel id="state-starting-data">Starting data</FormLabel>
                        <RadioGroup aria-labelledby="state-starting-data" value={startFrom}
                            onChange={event => { setStartFrom(event.target.value); setError(''); }}>
                            <FormControlLabel value="saved" control={<Radio />} label={'Copy saved JSON from ' + selectedState.label} />
                            <FormControlLabel value="draft" control={<Radio />} label="Copy current JSON draft" />
                            <FormControlLabel value="provided" control={<Radio />} label="Import or paste JSON" />
                            <FormControlLabel value="blank" control={<Radio />} label="Start with blank JSON" />
                        </RadioGroup>
                    </FormControl>}
                    {addingState && startFrom === 'provided' && <>
                        <Button component="label" startIcon={<Upload size={16}/>} disabled={pending}>Import JSON file
                            <input type="file" accept=".json,application/json" hidden onChange={async event=>{
                                const file=event.target.files?.[0]; if(!file)return;
                                try {if(file.size>900000)throw new Error('Choose JSON under 900 KB.'); const raw=await file.text(); const value=JSON.parse(raw); if(!value||typeof value!=='object')throw new Error('Expected an object or array.'); setProvided(JSON.stringify(value,null,2));setFileError('');} catch(error){setFileError(error.message);}
                            }}/>
                        </Button>
                        <TextField label="Sample JSON (review before saving)" multiline minRows={5} maxRows={12} fullWidth value={provided} disabled={pending} onChange={event=>setProvided(event.target.value)} slotProps={{htmlInput:{spellCheck:false,style:{fontFamily:'monospace'}}}}/>
                        <Alert severity="warning">Review JSON for private information and credentials before saving. Fixtures may be included in exports and backups.</Alert>
                        {fileError && <Alert severity="error">{fileError}</Alert>}
                    </>}
                    {error && <Alert severity="error">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button type="button" startIcon={<X size={16} aria-hidden="true" />} onClick={onClose} autoFocus={!needsName} disabled={pending}>Cancel</Button>
                {exporting && unsaved && <Button type="button" disabled={pending} onClick={event => submit(event, false)}>Export saved version</Button>}
                <Button type="submit" variant="contained" startIcon={<ActionIcon size={16} aria-hidden="true" />} color={deleting ? 'error' : 'primary'} disabled={!valid || pending}>
                    {pending ? 'Working…' : exporting && unsaved ? 'Save and export' : submitLabel}
                </Button>
            </DialogActions>
        </Box>
    </Dialog>;
}
