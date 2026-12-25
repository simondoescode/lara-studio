import {useEffect,useRef,useState} from 'react';
import {Box,Button,Snackbar,Typography} from '@mui/material';
import {Upload} from 'lucide-react';

/** One short confirmation at a time; a newer message replaces the last. */
export function Toast({toast,onClose}){
    return <Snackbar key={toast?.id} open={Boolean(toast)} message={toast?.message} autoHideDuration={toast?.action?9000:4500} anchorOrigin={{vertical:'bottom',horizontal:'center'}} className="studio-toast"
        onClose={(_,reason)=>{if(reason!=='clickaway')onClose();}}
        action={toast?.action&&<Button size="small" color="inherit" onClick={()=>{onClose();toast.action.run();}}>{toast.action.label}</Button>}/>;
}

const carriesFiles=event=>Array.from(event.dataTransfer?.types??[]).includes('Files');
/** Accepts a ZIP dropped anywhere, before the code editor can insert it as text. */
export function DropImport({enabled,onDrop}){
    const [over,setOver]=useState(false);
    const latest=useRef(null);latest.current={enabled,onDrop};
    useEffect(()=>{
        let depth=0;
        function handle(event){
            if(!carriesFiles(event))return;
            event.preventDefault();event.stopPropagation();
            const {enabled,onDrop}=latest.current;
            if(event.type==='dragenter')depth++;
            else if(event.type==='dragleave')depth=Math.max(0,depth-1);
            else if(event.type==='drop'){
                depth=0;
                const file=event.dataTransfer.files[0];
                if(enabled&&file)onDrop(file);
            }else event.dataTransfer.dropEffect=enabled?'copy':'none';
            setOver(enabled&&depth>0);
        }
        const names=['dragenter','dragover','dragleave','drop'];
        names.forEach(name=>window.addEventListener(name,handle,true));
        return()=>names.forEach(name=>window.removeEventListener(name,handle,true));
    },[]);
    return over?<Box className="studio-drop"><Upload size={28}/><Typography variant="h6" component="p">Drop a ZIP to import it</Typography></Box>:null;
}
