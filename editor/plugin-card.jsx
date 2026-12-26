import {useState} from 'react';
import {Box,ButtonBase,Chip,Typography} from '@mui/material';
import {Check} from 'lucide-react';
import {PluginBadge} from './plugin-badge';

/** One selectable plugin. A picture that is missing or fails to load leaves a plain placeholder. */
export function PluginCard({title,description,meta,icon,thumbnail,checked,disabled,added,onToggle}){
    const [failed,setFailed]=useState({});
    const fail=kind=>()=>setFailed(old=>({...old,[kind]:true}));
    const badge=size=>icon&&!failed.icon?<img src={icon} alt="" width={size} height={size} className="studio-plugin-icon" loading="lazy" onError={fail('icon')}/>:<PluginBadge name={title} size={size}/>;
    return <ButtonBase role="checkbox" aria-checked={checked} aria-label={title} disabled={disabled} className={'studio-card'+(checked?' is-selected':'')} onClick={onToggle}>
        <Box className="studio-thumbnail">
            {thumbnail&&!failed.thumbnail?<img src={thumbnail} alt="" loading="lazy" decoding="async" onError={fail('thumbnail')}/>:badge(44)}
            <Box className="studio-card-check" aria-hidden="true">{checked&&<Check size={14} strokeWidth={3}/>}</Box>
        </Box>
        <Box className="studio-card-text">
            {badge(28)}
            <Box sx={{minWidth:0,flex:1}}>
                <Typography component="span" variant="body2" sx={{fontWeight:600,display:'block',overflowWrap:'anywhere'}}>{title}</Typography>
                {description&&<Typography component="span" variant="caption" className="studio-card-description">{description}</Typography>}
                {meta&&<Typography component="span" variant="caption" color="text.secondary" sx={{display:'block',mt:0.25,overflowWrap:'anywhere'}}>{meta}</Typography>}
                {added&&<Chip component="span" size="small" label="In your workspace" sx={{mt:0.5,height:20,fontSize:11}}/>}
            </Box>
        </Box>
    </ButtonBase>;
}
