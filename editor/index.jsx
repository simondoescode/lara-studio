import { useCallback, useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { RefreshCw, Search, CircleHelp, Download, Github } from 'lucide-react';
import {
    Alert, AppBar, Box, Button, CircularProgress, CssBaseline, LinearProgress, Stack, Toolbar, Typography, useMediaQuery,
} from '@mui/material';
import { ActivityRail, LayoutControls, MobileNav, StudioStatus, StudioMark, FileTabs } from './studio-shell';
import { StudioSettings } from './studio-settings';
import { useFrameworkIndex } from './framework-index';
import { useFrameworkContext } from './framework-context';
import { DeveloperPanel } from './developer-panel';
import { deviceProfile } from './display-profiles.mjs';
import { shortcutAction, adjacentFile, panelKey, panelLayout, appendRenderOutput, studioLayout, layoutKey, fileTabKey, restoreFileTabs, reconcileFileTabs, rememberFileTab, currentFile, closeFileTab } from './studio.mjs';
import { createTheme, ThemeProvider, useColorScheme } from '@mui/material/styles';
import { ImportDialog, PluginDialog, PluginSidebar, SidebarToggle, WorkspaceMenu } from './plugins';
import { SourcePane } from './source-pane';
import { PreviewPane } from './preview-pane';
import { CommandPalette, GlobalSearch, AssetManager } from './productivity';
import { ComponentLibrary, DataExplorer } from './authoring';
import { Welcome } from './welcome';
import { OpenRepository } from './open-repository';
import { Gallery } from './gallery';
import { PluginDetails } from './plugin-details';
import { PluginBadge } from './plugin-badge';
import { Checklist } from './checklist';
import { DropImport, Toast } from './feedback';
import { checklistKey, checklistSteps, completeStep, importSummary, restoreChecklist, shareAddress, sourceLabel } from './onboarding.mjs';
import { onboardingKey, version } from './release.mjs';

import { Divider } from './ui';
import { useWorkspace, fileDraft } from './workspace';
import { readEntry } from './navigation.mjs';
import { useNavigation } from './use-navigation';
import { hosted, isHosted } from './transport';
import '@fontsource/roboto/latin-300.css';
import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/roboto/latin-700.css';
import './editor.css';

const query = new URLSearchParams(window.location.search);
const linkedRepository = isHosted ? query.get('repo') ?? (query.get('screen') === 'repo' ? '' : null) : null;
const linkedScreen = query.get('screen');
const savedEntry = readEntry(history.state);
const themeKey = 'larapaper-theme';
const sidebarKey = 'larapaper-plugins-sidebar';
const theme = createTheme({
    typography: {fontFamily:'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',fontSize:13,button:{textTransform:'none',fontWeight:500}},
    shape:{borderRadius:4},
    components:{
        // Fixed tooltips cannot widen the page while the window is being resized.
        MuiTooltip:{defaultProps:{slotProps:{popper:{popperOptions:{strategy:'fixed'}}}}},
        MuiButton:{defaultProps:{disableElevation:true},styleOverrides:{root:{minHeight:28}}},MuiTab:{styleOverrides:{root:{minHeight:34,minWidth:0,padding:'6px 12px',textTransform:'none'}}},MuiTabs:{styleOverrides:{root:{minHeight:34}}}},
    colorSchemes: {
        light: {
            palette: {
                primary: { main: '#ad4518', contrastText: '#fff' },
                background: { default: '#f4f2e9', paper: '#fff' },
                text: { primary: '#24231f', secondary: '#5e594f' },
                divider: '#d5d0c4',
                action: { hover: 'rgba(173, 69, 24, 0.08)', selected: 'rgba(173, 69, 24, 0.14)' },
                workspace: { sidebar: '#e9e5da', display: '#e8e4d9' },
            },
        },
        dark: {
            palette: {
                primary: { main: '#f0a36f', contrastText: '#29231e' },
                background: { default: '#24231f', paper: '#2b2925' },
                text: { primary: '#eee8da', secondary: '#bbb3a5' },
                divider: '#48443c',
                action: { hover: 'rgba(240, 163, 111, 0.08)', selected: 'rgba(240, 163, 111, 0.15)' },
                workspace: { sidebar: '#2c2a25', display: '#333029' },
            },
        },
    },
    cssVariables: { colorSchemeSelector: 'data' },
});

function storage(key) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function remember(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {}
}

function App() {
    const model = useWorkspace(query.get('sample') ?? '', query.get('size') ?? 'full');
    const { workspace, loading } = model;
    const view = workspace?.view;
    const catalog = workspace?.plugins ?? [];
    const active = catalog.find(plugin => plugin.key === view?.plugin);
    const { mode, systemMode, setMode } = useColorScheme();
    const dark = (mode === 'system' ? systemMode : mode) === 'dark';
    const [compare, setCompare] = useState(query.get('compare') === '1');
    const [tab, setTab] = useState(()=>['blade','data','shared','settings','transform','none'].includes(query.get('section'))?query.get('section'):'blade');
    const [selectedFile,setSelectedFile]=useState(query.get('file'));
    const [jump, setJump] = useState(null);
    const [transformPreview, setTransformPreview] = useState(null);
    const folder = hosted?.activeFolder;
    const applied = transformPreview?.sample === view?.sample && transformPreview?.folder === folder ? transformPreview?.data : undefined;
    useEffect(() => { setTransformPreview(null); }, [view?.sample, folder]);
    const [reports, setReports] = useState({});
    const [output,setOutput]=useState([]);
    const [panel,setPanel]=useState(()=>{const saved=panelLayout(storage(panelKey));return ['validation','playground'].includes(query.get('section'))?{...saved,open:true,tab:query.get('section')==='validation'?'problems':'transform'}:saved;});
    useEffect(()=>remember(panelKey,JSON.stringify(panel)),[panel]);
    const [displaySettings,setDisplaySettings]=useState({profileId:'og',orientation:'landscape',depth:null});
    const profile=deviceProfile(displaySettings.profileId,displaySettings.orientation,displaySettings.depth);
    const frameworkContext=useFrameworkContext(view?.plugin);
    const frameworkIndex=useFrameworkIndex(frameworkContext);
    const [testData,setTestData]=useState(null);
    const testPayload=testData?.sample===view?.sample?testData?.payload:undefined;
    useEffect(()=>setTestData(null),[view?.sample,applied]);
    function openDeveloper(tab){setPanel(old=>({...old,tab,open:true}));}
    function applyTransform(data){setTestData(null);setTransformPreview({sample:view.sample,folder,data});}
    const [layout,setLayout]=useState(()=>studioLayout(storage(layoutKey)));
    const {share,focus,density}=layout;
    const setShare=share=>setLayout(old=>({...old,share}));
    const setFocus=focus=>setLayout(old=>({...old,focus}));
    const [mobileView,setMobileView]=useState(savedEntry?.place.show==='code'?'code':'preview');
    const narrow=useMediaQuery('(max-width:767px)');
    useEffect(()=>remember(layoutKey,JSON.stringify(layout)),[layout]);
    const docked = useMediaQuery('(min-width:1100px)');
    const [dockOpen, setDockOpen] = useState(() => storage(sidebarKey) !== 'false');
    const [mobileOpen, setMobileOpen] = useState(false);
    const sidebarOpen = docked ? dockOpen : mobileOpen;
    const [operation, setOperation] = useState(null);
    const tabsKey=fileTabKey(hosted?.baselineScope??'local');
    const [openTabs,setOpenTabs]=useState(()=>restoreFileTabs(storage(tabsKey)));
    const activeFile=currentFile(view,tab,selectedFile);
    const visibleTabs=workspace?reconcileFileTabs(openTabs,catalog):[];
    const [online,setOnline]=useState(navigator.onLine);
    useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
    const [tool,setTool]=useState(null);
    const shortcutHandler=useRef(null);
    const [sidebarView,setSidebarView]=useState('explorer');
    const [buildTool,setBuildTool]=useState('components');
    const [visitedTools,setVisitedTools]=useState({});
    const insertTarget=useRef(null);
    const [insertNotice,setInsertNotice]=useState('');
    useEffect(()=>setInsertNotice(''),[activeFile?.id]);
    const bladeSelected=Boolean(activeFile&&['blade','shared'].includes(activeFile.section)&&view?.sections.find(s=>s.key===activeFile.section)?.files.find(f=>f.id===activeFile.id)?.writable);
    const fixtureFile=view?.sections.find(s=>s.key==='data')?.files[0];
    const fixtureText=fixtureFile?fileDraft(fixtureFile,model.drafts).text:'{}';
    function openSidebar(name){const build=['assets','components','data'].includes(name);if(build){setBuildTool(name);setVisitedTools(old=>({...old,[name]:true}));name='build';}else if(name==='build'){setVisitedTools(old=>({...old,[buildTool]:true}));}else setVisitedTools(old=>({...old,[name]:true}));setSidebarView(name);setInsertNotice('');if(docked){setDockOpen(true);remember(sidebarKey,'true');}else setMobileOpen(true);}
    function selectBuildTool(name){setBuildTool(name);setVisitedTools(old=>({...old,[name]:true}));setInsertNotice('');}
    function selectSidebar(name){if(sidebarOpen&&sidebarView===name)toggleSidebar();else openSidebar(name);}
    function insertSnippet(value){if(loading||!bladeSelected||insertTarget.current?.id!==activeFile.id||!insertTarget.current.insert(value)){setInsertNotice('Open an editable Blade file and exit diff mode before inserting.');return;}setInsertNotice('Inserted into '+activeFile.name+' · unsaved draft');if(!docked){setMobileOpen(false);setMobileView('code');}if(focus==='preview')setFocus('workbench');}
    const [returning]=useState(()=>storage(onboardingKey)==='seen');
    const [welcome,setWelcome]=useState(()=>linkedRepository===null&&(linkedScreen==='start'||(!returning&&linkedScreen!=='gallery')));
    function closeWelcome(){remember(onboardingKey,'seen');setWelcome(false);}
    const [renderMode,setRenderMode]=useState('html');
    // null is closed; a string is open with that address already filled in.
    const [repository,setRepository]=useState(linkedRepository);
    // The repository last listed in that dialog, so a refresh lists it again.
    const [foundRepository,setFoundRepository]=useState(null);
    const [importing,setImporting]=useState(false);
    const [gallery,setGallery]=useState(isHosted&&linkedRepository===null&&linkedScreen==='gallery');
    const [busy,setBusy]=useState(false);
    const [toast,setToast]=useState(null);
    const notify=(message,action)=>setToast({id:Date.now(),message,action});
    const [checklist,setChecklist]=useState(()=>restoreChecklist(storage(checklistKey),returning));
    useEffect(()=>remember(checklistKey,JSON.stringify(checklist)),[checklist]);
    const complete=useCallback(id=>setChecklist(old=>completeStep(old,id)),[]);
    const editedData=Object.keys(model.drafts).some(id=>id.includes('/fixtures/'));
    useEffect(()=>{if(editedData)complete('edit');},[editedData]);
    useEffect(()=>{if(compare)complete('layouts');},[compare]);
    useEffect(()=>{if(renderMode==='eink'||renderMode==='comparison')complete('eink');},[renderMode]);
    const canImport=isHosted&&Boolean(workspace?.canManage)&&!hosted.activeFolder?.single;
    useEffect(()=>{if(workspace&&repository!==null&&!canImport){setRepository(null);notify('Open a browser workspace or a folder of plugins to add this repository.');}},[Boolean(workspace),repository,canImport]);
    useEffect(()=>{if(workspace&&gallery&&!canImport){setGallery(false);notify('Open a browser workspace or a folder of plugins to add more.');}},[Boolean(workspace),gallery,canImport]);
    useEffect(()=>setFoundRepository(null),[repository]);
    useEffect(()=>{document.title=(active?active.label+' · ':'')+'Lara Studio';},[active?.label]);
    // Hosted drafts are stored as you type. Anywhere else, closing the page would lose them.
    const losesDrafts=Object.keys(model.drafts).length>0&&(!isHosted||Boolean(model.draftError));
    useEffect(()=>{
        if(!losesDrafts)return;
        const warn=event=>event.preventDefault();
        window.addEventListener('beforeunload',warn);
        return()=>window.removeEventListener('beforeunload',warn);
    },[losesDrafts]);
    const screen=operation?'dialog':repository!==null?'repo':gallery?'gallery':importing?'import':tool==='settings'?'settings':tool?'tool':welcome?'start':mobileOpen&&!docked?'files':null;
    const navigation=useNavigation({
        now:workspace?{screen,place:{sample:view?.sample??'',size:view?.size??'full',section:tab,file:activeFile?.id??null,compare,
            show:narrow?mobileView:null,repo:repository===null?'':foundRepository??repository}}:null,
        // A workspace can be empty; otherwise the plugin and its sample must still exist.
        available:({place,stack})=>(place.sample?catalog.some(plugin=>plugin.states.some(state=>state.sample===place.sample)):!catalog.length)
            &&(canImport||!['repo','gallery','import'].includes(stack.at(-1)))&&(!docked||stack.at(-1)!=='files'),
        busy,
        onVisit:async({place,stack},current)=>{
            const top=stack.at(-1)??null;
            if(top==='start')setWelcome(true);else if(welcome)closeWelcome();
            setOperation(null);
            setRepository(top==='repo'?place.repo??'':null);
            setGallery(top==='gallery');
            setImporting(top==='import');
            setTool(top==='settings'?'settings':null);
            setMobileOpen(!docked&&stack.includes('files'));
            if(place.sample&&(loading||place.sample!==view?.sample||place.size!==view?.size)&&!await model.load(place.sample,place.size))return;
            if(!current())return;
            setCompare(place.compare);
            setJump(null);
            setTab(place.section);
            setSelectedFile(place.file);
            if(narrow&&place.show)setMobileView(place.show);
        },
    });
    function openRepository(address=''){
        if(!canImport){notify('Open a browser workspace or a folder of plugins to add more.');return;}
        closeWelcome();setImporting(false);setRepository(address);
    }
    function openGallery(){
        if(!canImport){notify('Open a browser workspace or a folder of plugins to add more.');return;}
        closeWelcome();setGallery(true);
    }
    function openImport(){closeWelcome();setImporting(true);}
    function finishImport(imported){
        remember(onboardingKey,'seen');
        setRepository(null);setImporting(false);setGallery(false);
        chooseTab('blade');
        if(narrow)setMobileView('preview');
        const {message,needsData}=importSummary(imported);
        notify(message,needsData?{label:'Add data',run:()=>chooseTab('data')}:undefined);
    }
    async function dropImport(file){
        if(!/\.zip$/i.test(file.name)){notify('Drop a ZIP file to import a plugin.');return;}
        notify('Importing '+file.name+'…');
        try{finishImport(await model.importZip(file));closeWelcome();}catch(error){notify(error.message);}
    }
    async function saveEverything(){
        if(!Object.keys(model.drafts).length)return;
        try{
            const {saved,failed}=await model.saveAll();
            notify(failed.length?'Saved '+saved+'. Could not save '+failed.join(', ')+'.':'Saved '+saved+' file'+(saved===1?'':'s')+'.');
        }catch(error){notify(error.message);}
    }
    async function shareSource(source){
        const link=shareAddress(source,window.location.href);
        try{await navigator.clipboard.writeText(link);notify('Share link copied.');}catch{notify(link);}
    }
    async function reloadApp(){try{await model.reloadApp();}catch(error){notify(error.message);}}
    function finishOperation(mode,name){
        const done={create:'Created ',rename:'Renamed to ',duplicate:'Created ',delete:'Deleted ',export:'Exported '}[mode];
        if(done)notify(done+name+'.');
        if(mode==='export')complete('export');
    }
    function runStep(id){
        if(!view)return;
        if(!docked)setMobileOpen(false);
        if(id==='edit')chooseTab('data');
        else if(id==='layouts'||id==='eink'){
            if(id==='layouts')setCompare(true);else setRenderMode('eink');
            if(narrow)setMobileView('preview');else if(focus==='code')setFocus('workbench');
        }else if(id==='validate')openDeveloper('problems');
        else if(id==='details')manage('details',active);
        else manage('export',active);
    }
    useEffect(()=>{if(workspace&&!loading)setOpenTabs(old=>rememberFileTab(reconcileFileTabs(old,catalog),currentFile(view,tab,selectedFile)));},[workspace,tab,selectedFile,loading]);
    useEffect(()=>{if(workspace&&!loading)remember(tabsKey,JSON.stringify(visibleTabs.map(({id,sample,size})=>({id,sample,size}))));},[openTabs,workspace,loading,tabsKey]);
    const selectedSource=view?.sections.find(s=>s.key===tab)?.files.find(f=>f.id===activeFile?.id);
    function resetLayout(){
        setLayout(studioLayout(null));setPanel(panelLayout(null));
        setDockOpen(true);remember(sidebarKey,'true');setSidebarView('explorer');
        setMobileOpen(false);setMobileView('preview');
    }
    shortcutHandler.current=e=>{
        if(tool||welcome||operation||repository!==null||importing||gallery||document.activeElement?.closest('[role="dialog"],[role="menu"]'))return;
        const action=shortcutAction(e);if(!action)return;
        if(['save','save-all','panel','previous','next'].includes(action)&&!view)return;
        e.preventDefault();
        if(action==='commands'||action==='files')setTool(action);
        else if(action==='search')openSidebar('search');
        else if(action==='sidebar')toggleSidebar();
        else if(action==='panel')setPanel(old=>({...old,open:!old.open}));
        else if(action==='save-all')saveEverything();
        else if(action==='save'){if(!loading&&selectedSource?.writable&&model.drafts[selectedSource.id]&&!model.saves[selectedSource.id]?.pending&&!model.saves[selectedSource.id]?.conflict)model.save(selectedSource);}
        else {const next=adjacentFile(visibleTabs,activeFile?.id,action==='previous'?-1:1);if(next)openWorkspaceTab(next);}
    };
    useEffect(()=>{const listener=e=>shortcutHandler.current?.(e);window.addEventListener('keydown',listener,true);return()=>window.removeEventListener('keydown',listener,true);},[]);

    const onReport = useCallback((key, report) => {
        setReports(previous => ({ ...previous, [key]: report }));
        if(!report.pending){const at=Date.now();setOutput(old=>appendRenderOutput(old,key,report,at));}
    }, []);

    function toggleSidebar() {
        if (docked) {
            remember(sidebarKey, String(!dockOpen));
            setDockOpen(!dockOpen);
        } else {
            setMobileOpen(!mobileOpen);
        }
    }

    function changeView(sample, size) {
        if (sample === view?.sample && size === view?.size) return;
        setJump(null);
        model.load(sample, size);
    }

    /** Opens a file as one step in browser history, even when its plugin has to load first. */
    async function navigateTo(entry,reload=false) {
        const token=navigation.begin();
        try{
            if((reload||entry.sample!==view?.sample||entry.size!==view?.size)&&!await model.load(entry.sample,entry.size))return false;
            chooseTab(entry.section,entry.id);
            return true;
        }finally{navigation.end(token);}
    }
    async function openWorkspaceTab(entry) {
        if(loading)return false;
        return navigateTo(entry);
    }
    async function closeWorkspaceTab(entry) {
        if(loading)return;
        const {remaining,next}=closeFileTab(visibleTabs,entry.id,activeFile?.id);
        if(next&&!await openWorkspaceTab(next))return;
        if(next===null)chooseTab('none');
        setOpenTabs(old=>old.filter(t=>t.id!==entry.id));
    }
    function openPlugin(plugin) {
        if(loading)return;
        const previous=[...visibleTabs].reverse().find(t=>t.plugin===plugin.key);
        const file=previous??plugin.files?.find(f=>f.section==='blade');
        if(file)openWorkspaceTab(file).then(ok=>{if(ok)setMobileOpen(false);});
        else if(plugin.states[0]){chooseTab('blade');changeView(plugin.states[0].sample,'full');setMobileOpen(false);}
    }
    function chooseTab(next,id=null) {
        if(next==='playground'||next==='validation'){openDeveloper(next==='playground'?'transform':'problems');return;}
        if(narrow)setMobileView('code');
        if(focus==='preview')setFocus('workbench');
        setJump(null);
        setSelectedFile(id);
        setTab(next);
    }
    async function openExplorerFile(file){
        const same=file.plugin===view?.plugin;
        const size=file.section==='blade'?file.size:same?view.size:file.size;
        const sample=file.section==='data'?file.sample:same?view.sample:file.sample;
        if(await openWorkspaceTab({...file,size,sample}))setMobileOpen(false);
    }
    function focusPreview(){if(narrow)setMobileView('preview');else setFocus(focus==='preview'?'workbench':'preview');}
    function chooseSize(size) {
        if (compare && size !== view.size) chooseTab('blade');
        changeView(view.sample, size);
    }

    function showChecklist(){
        setChecklist(old=>({done:old.done.length===checklistSteps.length?[]:old.done,hidden:false}));
        closeWelcome();
        // The checklist follows a plugin, so make one first in an empty workspace.
        if(view)openSidebar('explorer');else manage('create');
    }
    function manage(mode, plugin, fixtureContent) {
        setOperation({ mode, plugin, fixtureContent });
    }

    async function openSearchResult(match){
        const file=match.file;
        if(await navigateTo(file,true)){
            setJump({file:file.id,line:match.line,column:match.column});if(!docked)setMobileOpen(false);
        }
    }
    async function jumpToProblem(key,error){
        const file=active?.files?.find(f=>f.id===error.file);
        if(!file)return;
        const size=file.section==='blade'?key:view.size;
        const sample=file.section==='data'?file.sample:view.sample;
        if(await openWorkspaceTab({...file,size,sample})){setJump({...error});setPanel(old=>({...old,open:false}));}
    }
    const commands=[
        {id:'studio-settings',label:'Studio settings',run:()=>setTool('settings')},
        {id:'quick-open',label:'Quick open file',hint:'Ctrl/⌘+P',run:()=>setTool('files')},
        {id:'reset-layout',label:'Reset workspace layout',run:resetLayout},
        {id:'help',label:'Start screen and help',keywords:'getting started welcome examples',run:()=>setWelcome(true)},
        {id:'gallery',label:'Plugin gallery',keywords:'browse examples import community',disabled:!canImport,run:openGallery},
        {id:'repository',label:'Open from GitHub',keywords:'repo import clone',disabled:!canImport,run:()=>openRepository()},
        {id:'import',label:'Import ZIP',disabled:!canImport,run:openImport},
        {id:'details',label:'Plugin icon and details',keywords:'thumbnail description category author',disabled:!view,run:()=>manage('details',active)},
        {id:'export',label:'Export plugin ZIP',disabled:!view,run:()=>manage('export',active)},
        {id:'save-all',label:'Save all files',hint:'Ctrl/⌘+Shift+S',disabled:!Object.keys(model.drafts).length,run:saveEverything},
        {id:'checklist',label:'Show the first-plugin checklist',disabled:!view,run:showChecklist},
        ...(isHosted?[{id:'reload-app',label:'Reload app',run:reloadApp}]:[]),
        {id:'workbench',label:'Layout: Workbench',run:()=>setFocus('workbench')},
        {id:'code-only',label:'Layout: Code only',run:()=>{setFocus('code');setMobileView('code');}},
        {id:'preview-only',label:'Layout: Display only',run:()=>{setFocus('preview');setMobileView('preview');}},
        {id:'density',label:density==='compact'?'Use comfortable density':'Use compact density',run:()=>setLayout(old=>({...old,density:old.density==='compact'?'comfortable':'compact'}))},
        {id:'search',label:'Search workspace',hint:'Ctrl/⌘+Shift+F',run:()=>openSidebar('search'),disabled:!view},
        ...[['assets','Open asset manager'],['components','Open component library'],['data','Open JSON data explorer']].map(([name,label])=>({id:name,label,disabled:!view,run:()=>openSidebar(name)})),
        {id:'theme',label:dark?'Switch to Paper Light':'Switch to Midnight Ink',run:()=>setMode(dark?'light':'dark')},
        {id:'sidebar',label:'Toggle plugin sidebar',run:toggleSidebar},
        {id:'new',label:'New plugin',disabled:!workspace?.canManage,run:()=>manage('create')},
        {id:'compare',label:compare?'Single layout preview':'Compare all layouts',disabled:!view,run:()=>setCompare(!compare)},
        ...((view?.sections??[]).map(s=>({id:'section-'+s.key,label:'Open '+s.label,run:()=>chooseTab(s.key)}))),
        {id:'playground',label:'Open transform playground',disabled:!view,run:()=>chooseTab('playground')},
        {id:'validate',label:'Validate plugin',disabled:!view,run:()=>openDeveloper('problems')},
        {id:'output',label:'Show render output',disabled:!view,run:()=>openDeveloper('output')},
        {id:'tests',label:'Show test results',disabled:!view,run:()=>openDeveloper('tests')},
        {id:'toggle-panel',label:'Toggle developer panel',disabled:!view,run:()=>setPanel(old=>({...old,open:!old.open}))},
        ...((view?.sections.find(s=>s.key===tab)?.files??[]).filter(file=>file.id===activeFile?.id&&file.writable&&model.drafts[file.id]&&!model.saves[file.id]?.pending&&!model.saves[file.id]?.conflict).map(file=>({id:'save-'+file.id,label:'Save '+file.name,run:()=>model.save(file)}))),
        ...catalog.map(p=>({id:'plugin-'+p.key,label:'Open plugin: '+p.label,run:()=>openPlugin(p)})),
        ...catalog.flatMap(p=>(p.files??[]).map(file=>({id:'file-'+file.id,label:'Open '+file.name+' · '+p.label,keywords:file.id,run:()=>openExplorerFile(file)}))),
    ];
    const layouts = view?.layouts.filter(layout => compare || layout.key === view.size) ?? [];
    const applicableReports = layouts.map(layout => reports[layout.key]).filter(report => report?.sample === view?.sample);
    const sourceReport = applicableReports.find(report => report.error?.line)
        ?? applicableReports.find(report => report.error)
        ?? { pending: !applicableReports.length || applicableReports.some(report => report.pending) };
    return <Box className={'app-shell studio-shell density-'+density}>
        <ActivityRail open={sidebarOpen} activeView={sidebarView} onExplorer={()=>selectSidebar('explorer')} onSearch={()=>selectSidebar('search')} onBuild={()=>selectSidebar('build')} onTheme={()=>setMode(dark?'light':'dark')} dark={dark} hasView={Boolean(view)} onSettings={()=>setTool('settings')}/>
        <PluginSidebar docked={docked} open={sidebarOpen} onClose={() => setMobileOpen(false)} onToggle={toggleSidebar}
            catalog={catalog} sources={model.sources} onGallery={canImport?openGallery:undefined} onRepository={canImport?openRepository:undefined} onImport={canImport?openImport:undefined} onShare={shareSource}
            footer={view&&!checklist.hidden&&<Checklist state={checklist} onStep={runStep} onHide={()=>setChecklist(old=>({...old,hidden:true}))}/>}
            active={view?.plugin} canManage={workspace?.canManage} drafts={model.drafts}
            sidebarView={sidebarView} onSelectView={openSidebar} buildTool={buildTool} onSelectBuildTool={selectBuildTool} hasView={Boolean(view)} toolContent={<>
                {visitedTools.search&&<Box hidden={sidebarView!=='search'}><GlobalSearch embedded active={sidebarOpen&&sidebarView==='search'} model={model} onOpen={openSearchResult}/></Box>}
                {view&&sidebarView==='build'&&<Box className="studio-insert-target"><Typography variant="caption" color="text.secondary">{bladeSelected?'Insert into '+activeFile.name:'Open an editable Blade file to insert snippets.'}</Typography>{insertNotice&&<Typography role="status" variant="caption" color="primary">{insertNotice}</Typography>}</Box>}
                {view&&visitedTools.assets&&<Box hidden={sidebarView!=='build'||buildTool!=='assets'}><AssetManager key={view.plugin} embedded plugin={view.plugin} canInsert={bladeSelected&&!loading} onInsert={insertSnippet}/></Box>}
                {view&&visitedTools.components&&<Box hidden={sidebarView!=='build'||buildTool!=='components'}><ComponentLibrary embedded frameworkContext={frameworkContext} profile={profile} layout={view.size} canInsert={bladeSelected&&!loading} onInsert={insertSnippet}/></Box>}
                {view&&visitedTools.data&&<Box hidden={sidebarView!=='build'||buildTool!=='data'}><DataExplorer key={view.sample} embedded fixture={fixtureText} previewData={testPayload??applied} canInsert={bladeSelected&&!loading} onInsert={insertSnippet}/></Box>}
            </>} view={view} activeFile={activeFile?.id} activeSection={tab} onOpenFile={openExplorerFile} onOpen={openPlugin} onManage={manage} />
        <Box component="main" className="workspace-body">
            <AppBar position="static" color="inherit" elevation={0}
                sx={{ position: 'relative', bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
                <Toolbar variant="dense" disableGutters sx={{ minHeight: 40, px: {xs:0.75,sm:1}, gap: {xs:0.25,sm:0.75} }}>
                    {narrow && <><SidebarToggle open={mobileOpen} onClick={toggleSidebar}/><StudioMark size={24}/></>}
                    {active?.icon&&<PluginBadge name={active.label} icon={active.icon} size={22}/>}
                    <Typography className="studio-workspace-title" variant="h6" component="h1" noWrap sx={{fontWeight:600,minWidth:0,flexShrink:1,fontSize:'0.875rem'}}>
                        {active?.label ?? 'Plugins'}
                    </Typography>
                    {!narrow&&hosted?.github&&model.sources[view?.plugin]&&<Button size="small" color="inherit" component="a" className="studio-source-link" href={hosted.github.url(model.sources[view.plugin])} target="_blank" rel="noreferrer" startIcon={<Github size={14} aria-hidden="true"/>}>{sourceLabel(model.sources[view.plugin])}</Button>}
                    {hosted?.activeFolder && <Typography variant="caption" color="text.secondary" noWrap>Local folder</Typography>}
                    <Box sx={{flex:1}}/>
                    <Button className="studio-command" color="inherit" size="small" aria-label="Command palette" title="Ctrl/⌘+K" onClick={()=>setTool('commands')} startIcon={<Search size={16}/>} sx={{minWidth:32}}><span>Search or run a command</span><kbd>Ctrl K</kbd></Button>
                    {!narrow&&view&&<LayoutControls focus={focus} onChange={setFocus}/>}

                    {view&&<Button size="small" variant="outlined" aria-label="Export plugin" title="Export recipe ZIP" onClick={()=>manage('export',active)} startIcon={narrow?undefined:<Download size={16}/>} sx={{minWidth:32,px:{xs:0.75,sm:1.25}}}>{narrow?<Download size={16}/>:'Export'}</Button>}
                    {(!narrow||!isHosted)&&<Button size="small" color="inherit" aria-label="Help and getting started" title={'Start screen · Lara Studio v'+version} onClick={()=>setWelcome(true)} sx={{minWidth:32}}><CircleHelp size={18}/></Button>}
                    {isHosted && <WorkspaceMenu model={model} onGallery={openGallery} onRepository={()=>openRepository()} onImport={openImport} onSaveAll={saveEverything} onSettings={()=>setTool('settings')} onStart={()=>setWelcome(true)} onReload={reloadApp} />}
                </Toolbar>
                {loading && <LinearProgress aria-label="Loading plugin files" sx={{ position: 'absolute', inset: 'auto 0 0' }} />}
            </AppBar>

            {(tool==='commands'||tool==='files')&&<CommandPalette key={tool} commands={tool==='files'?commands.filter(c=>c.id.startsWith('file-')):commands} quickOpen={tool==='files'} onClose={()=>setTool(null)}/>}
            {tool==='settings'&&<StudioSettings mode={mode} onTheme={setMode} layout={layout} onDensity={density=>setLayout(old=>({...old,density}))} onReset={resetLayout} onReload={isHosted?model.reloadApp:undefined} onClose={()=>setTool(null)}/>}

            {!online&&<Alert severity="info" sx={{py:0}}>Offline · local editing may continue; remote assets and live requests require a connection.</Alert>}
            {model.error && <Alert severity="error" action={<Button color="inherit" startIcon={<RefreshCw size={16} aria-hidden="true" />} onClick={model.retry}>Retry</Button>}>
                {model.error}
            </Alert>}
            {model.notice && <Alert severity="warning">{model.notice}</Alert>}
            {model.draftError && <Alert severity="warning">{model.draftError}</Alert>}
            {model.historyError && <Alert severity="warning">{model.historyError}</Alert>}
            {!workspace && loading && <Box className="empty-content"><CircularProgress size={26} aria-label="Loading preview" /></Box>}
            {workspace && !view && <Stack className="empty-content" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Typography component="h2" variant="h6">No plugins yet</Typography>
                {workspace.canManage
                    ? <><Typography color="text.secondary">Import one from the gallery, or create your own.</Typography><Stack direction="row" useFlexGap spacing={1} sx={{flexWrap:'wrap',justifyContent:'center'}}>{canImport&&<Button variant="contained" onClick={openGallery}>Plugin gallery</Button>}<Button variant={canImport?'outlined':'contained'} onClick={() => setWelcome(true)}>Open start screen</Button></Stack></>
                    : <Typography color="text.secondary">The plugins folder needs to be writable to create a plugin.</Typography>}
            </Stack>}
            {view && <Box className={'preview-workspace focus-'+focus+' mobile-'+mobileView} style={{ '--editor-share': share + 'fr', '--preview-share': 100 - share + 'fr' }}>
                <SourcePane view={view} frameworkContext={frameworkContext} frameworkIndex={frameworkIndex} dark={dark} model={model} tab={tab} setTab={chooseTab} activeFile={activeFile?.id} fileTabs={<FileTabs tabs={visibleTabs} active={activeFile?.id} drafts={model.drafts} loading={loading} onOpen={openWorkspaceTab} onClose={closeWorkspaceTab}/>} onExplorer={()=>openSidebar('explorer')} onTool={openSidebar} insertTarget={insertTarget}
                    report={sourceReport} jump={jump} setJump={setJump}
                    previewData={testPayload??applied} />
                <Divider share={share} setShare={setShare} />
                <PreviewPane view={view} layouts={layouts} compare={compare} setCompare={setCompare}
                    chooseSize={chooseSize} states={active.states}
                    chooseState={sample => changeView(sample, view.size)} addState={() => manage('create-state', active)} renameState={() => manage('rename-state', active)} deleteState={() => manage('delete-state', active)}
                    model={model} reports={reports} onReport={onReport} transformData={applied} testPayload={testPayload} onClearTest={()=>setTestData(null)} onOpenTests={()=>openDeveloper('tests')} displaySettings={displaySettings} setDisplaySettings={setDisplaySettings} frameworkContext={frameworkContext} mode={renderMode} setMode={setRenderMode} />
            </Box>}
            {view&&<DeveloperPanel key={view.sample} view={view} model={model} panel={panel} onPanel={setPanel} profile={profile} frameworkContext={frameworkContext} states={active.states} reports={reports} output={output} onClearOutput={()=>setOutput([])} onJump={jumpToProblem} transformData={applied} onTransform={applyTransform} onClearTransform={()=>setTransformPreview(null)} onSaveFixture={view.canAddState?data=>manage('create-state',active,data):undefined} onTestApply={payload=>setTestData({sample:view.sample,payload})} onValidated={()=>complete('validate')}/>}
            {view&&<MobileNav active={mobileOpen?'files':mobileView} onChange={setMobileView} onFiles={()=>openSidebar('explorer')}/>}
            <StudioStatus view={view} model={model} report={sourceReport} online={online} isHosted={isHosted} folder={folder} version={version} tab={tab} onProblems={()=>openDeveloper('problems')}/>
        </Box>
        {workspace&&!loading&&welcome&&<Welcome catalog={catalog} active={view?.plugin} sources={model.sources} single={Boolean(hosted?.activeFolder?.single)} onGallery={openGallery} onRepository={()=>openRepository()} onImport={openImport} onOpenFolder={()=>model.switchFolder(()=>hosted.openFolder())} onRecentFolder={entry=>model.switchFolder(()=>hosted.openFolder(entry))} onChecklist={showChecklist} canManage={workspace.canManage} isHosted={isHosted} onOpenPlugin={openPlugin} onBusy={setBusy} onGalleryPlugin={async(gallery,plugin)=>{finishImport(await model.importRepository(gallery,[plugin]));closeWelcome();}} onCreate={()=>{closeWelcome();manage('create');}} onClose={closeWelcome}/>}
        {workspace&&repository!==null&&(canImport?<OpenRepository key={repository} initial={repository} onFound={setFoundRepository} onBusy={setBusy} model={model} onImported={finishImport} onClose={()=>setRepository(null)}/>:null)}
        {gallery&&workspace&&canImport&&<Gallery onBusy={setBusy} model={model} catalog={catalog} onImported={finishImport} onClose={()=>setGallery(false)}/>}
        {importing&&<ImportDialog onBusy={setBusy} model={model} onImported={finishImport} onClose={()=>setImporting(false)}/>}
        {isHosted&&<DropImport enabled={canImport&&!operation&&!gallery&&repository===null} onDrop={dropImport}/>}
        <Toast toast={toast} onClose={()=>setToast(null)}/>
        {operation?.mode==='details'&&<PluginDetails onBusy={setBusy} plugin={operation.plugin} sample={operation.plugin.key===view?.plugin?view.sample:operation.plugin.states[0].sample} model={model} onSaved={()=>{setOperation(null);complete('details');notify('Saved the icon and details.');}} onClose={()=>setOperation(null)}/>}
        {operation && operation.mode!=='details' && <PluginDialog onBusy={setBusy} operation={operation} model={model} onGallery={canImport?()=>{setOperation(null);openGallery();}:undefined}
            onDone={finishOperation} onStateCreated={() => chooseTab('data')} onClose={() => setOperation(null)} />}
    </Box>;
}

createRoot(document.getElementById('root')).render(
    <ThemeProvider theme={theme} modeStorageKey={themeKey}>
        <CssBaseline enableColorScheme />
        <App />
    </ThemeProvider>,
);
