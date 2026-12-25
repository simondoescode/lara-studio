import {Box,ButtonBase,Typography} from '@mui/material';

// Miniature e-ink sketches of what each starter renders. Kept as drawings so the gallery opens instantly.
const line=(x,y,w,h=4,o=1)=><rect key={x+'-'+y+'-'+w} x={x} y={y} width={w} height={h} opacity={o}/>;
const sketches={
    blank:<>{line(38,33,44,6)}</>,
    calendar:<>{line(10,9,42,6)}{[24,36,48,60].map(y=><g key={y}>{line(10,y,14)}{line(30,y,54,4,.55)}{line(10,y+7,100,1,.35)}</g>)}</>,
    weather:<>{line(40,10,40,4,.6)}<circle cx="42" cy="37" r="10" fill="none" stroke="currentColor" strokeWidth="3"/><text x="58" y="44" fontSize="22" fontWeight="700">12°</text>{line(36,58,48,4,.6)}</>,
    photo:<><rect width="120" height="72" opacity=".15"/><circle cx="88" cy="20" r="8" fill="var(--sketch-paper)"/><path d="M0 62L36 22L64 56L84 36L120 62V72H0Z" opacity=".65"/><rect x="6" y="56" width="40" height="11" fill="var(--sketch-paper)"/>{line(10,60,30,3)}</>,
    dashboard:<>{[[8,8],[62,8],[8,38],[62,38]].map(([x,y])=><g key={x+':'+y}><rect x={x} y={y} width="50" height="26" fill="none" stroke="currentColor"/>{line(x+15,y+6,20,3,.5)}{line(x+12,y+14,26,6)}</g>)}</>,
    chart:<>{line(10,8,40,5)}{[[20,38],[31,70],[42,54],[53,86],[64,44]].map(([y,w])=><g key={y}>{line(10,y,10,3,.5)}{line(25,y-1,w,6)}</g>)}</>,
    api:<><text x="60" y="34" fontSize="17" fontWeight="700" textAnchor="middle" fontFamily="monospace">{'{ … }'}</text>{line(38,46,44,4,.6)}</>,
};
export const starters=[
    {id:'blank',label:'Blank',description:'A single value to build on.'},
    {id:'calendar',label:'Agenda',description:'Times and titles in a list.'},
    {id:'weather',label:'Weather',description:'One large reading with details.'},
    {id:'photo',label:'Photo frame',description:'Full-bleed image and caption.'},
    {id:'dashboard',label:'Metrics',description:'Four numbers in a grid.'},
    {id:'chart',label:'Bar chart',description:'Weekly totals as bars.'},
    {id:'api',label:'API widget',description:'Fetches data with a transform.'},
];
export function StarterGallery({value,onChange,disabled}){
    function move(event){
        const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[event.key];
        if(!step)return;
        event.preventDefault();
        const next=starters[(starters.findIndex(item=>item.id===value)+step+starters.length)%starters.length];
        onChange(next.id);
        event.currentTarget.querySelector('[data-starter="'+next.id+'"]')?.focus();
    }
    return <Box role="radiogroup" aria-label="Starter template" className="studio-starters" onKeyDown={move}>
        {starters.map(({id,label,description})=><ButtonBase key={id} data-starter={id} role="radio" aria-checked={value===id} aria-label={label} aria-describedby={'starter-'+id} tabIndex={value===id?0:-1} disabled={disabled} className={'studio-starter'+(value===id?' is-selected':'')} onClick={()=>onChange(id)}>
            <svg viewBox="0 0 120 72" aria-hidden="true" fill="currentColor">{sketches[id]}</svg>
            <Typography variant="body2" component="span" sx={{fontWeight:600}}>{label}</Typography>
            <Typography id={'starter-'+id} variant="caption" component="span" color="text.secondary">{description}</Typography>
        </ButtonBase>)}
    </Box>;
}
