import {useState} from 'react';
import {Box,IconButton,TextField,Tooltip,Typography} from '@mui/material';
import {pluginIcons} from './plugin-icons.mjs';

/** A searchable grid of the built-in icons. */
export function IconPicker({selected,disabled,onPick}){
    const [query,setQuery]=useState('');
    const shown=pluginIcons.filter(([name,words])=>(name+' '+words).toLowerCase().includes(query.trim().toLowerCase()));
    return <Box>
        <TextField size="small" fullWidth placeholder="Search icons" value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==='Enter')event.preventDefault();}} slotProps={{htmlInput:{'aria-label':'Search icons'}}}/>
        <Box className="studio-icon-grid" role="group" aria-label="Icons">
            {shown.map(([name,,Icon])=><Tooltip key={name} title={name}><IconButton aria-label={name} aria-pressed={selected===undefined?undefined:selected===name} color={selected===name?'primary':'default'} disabled={disabled} onClick={event=>onPick(name,event.currentTarget.querySelector('svg').innerHTML)}><Icon size={20}/></IconButton></Tooltip>)}
            {!shown.length&&<Typography variant="caption" color="text.secondary" sx={{gridColumn:'1 / -1',p:1}}>No icon matches. Try another word.</Typography>}
        </Box>
    </Box>;
}
