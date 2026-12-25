import {Box,Button,ButtonBase,IconButton,LinearProgress,Stack,Typography} from '@mui/material';
import {Check,Circle,X} from 'lucide-react';
import {checklistSteps} from './onboarding.mjs';

export function Checklist({state,onStep,onHide}){
    const count=state.done.length,total=checklistSteps.length,complete=count===total;
    return <Box component="section" className="studio-checklist" aria-labelledby="checklist-title">
        <Stack direction="row" sx={{alignItems:'center'}}>
            <Typography id="checklist-title" variant="subtitle2" component="h2" sx={{flex:1}}>{complete?'You’re all set':'Your first plugin'}</Typography>
            <Typography variant="caption" color="text.secondary">{count} of {total}</Typography>
            <IconButton size="small" aria-label="Hide checklist" onClick={onHide}><X size={14}/></IconButton>
        </Stack>
        <LinearProgress variant="determinate" value={count/total*100} aria-label="Checklist progress" sx={{my:0.75,height:3}}/>
        {complete?<Stack spacing={0.5}><Typography variant="caption" color="text.secondary">You have edited, checked and exported a plugin. Find this list again on the start screen.</Typography><Button size="small" variant="outlined" onClick={onHide}>Done</Button></Stack>
            :<Box component="ol">{checklistSteps.map(step=>{
                const done=state.done.includes(step.id);
                return <li key={step.id}><ButtonBase className={done?'is-done':''} aria-label={step.label+(done?', done':'')} title={step.hint} onClick={()=>onStep(step.id)}>{done?<Check size={15} aria-hidden="true"/>:<Circle size={15} aria-hidden="true"/>}<span>{step.label}</span></ButtonBase></li>;
            })}</Box>}
    </Box>;
}
