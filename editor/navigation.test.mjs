import {test} from 'node:test';
import assert from 'node:assert/strict';
import {entryQuery,planEntry,planVisit,readEntry} from './navigation.mjs';
const place=(file,extra)=>({sample:'a/one',size:'full',section:'blade',file,compare:false,show:null,repo:'',...extra});
/** Follows plans the way a browser would, so whole journeys can be checked. */
function browser(){
    const entries=[];let at=0;
    return {
        see(next,settle){for(let i=0;i<5;i++){const plan=planEntry(entries[at]??null,next,settle);
            if(!plan)return this;
            if(plan.go){at+=plan.go;assert.ok(at>=0,'left the page');continue;}
            if(plan.push){entries.splice(++at,Infinity,plan.push);}else entries[at]=plan.replace;}
            throw new Error('never settled');},
        back(){at--;return entries[at];},
        get at(){return at;},get length(){return entries.length;},get entry(){return entries[at];},
    };
}
test('opening files adds steps; layouts and repeated renders do not',()=>{
    const b=browser().see({place:place('x')}).see({place:place('y')});
    assert.equal(b.length,2);
    b.see({place:place('y',{size:'quadrant'})}).see({place:place('y',{compare:true})});
    assert.equal(b.length,2);
    assert.equal(b.back().place.file,'x');
    b.see({place:place('x',{size:'quadrant'})},true);
    assert.equal(b.at,0);
});
test('a screen is one step, and closing it returns to the file',()=>{
    const b=browser().see({place:place('x')}).see({place:place('x'),screen:'gallery'});
    assert.equal(b.at,1);
    b.see({place:place('x')});
    assert.equal(b.at,0);
    // Importing from the gallery leaves the previous file one step back.
    b.see({place:place('x'),screen:'gallery'}).see({place:place('z'),screen:'gallery'}).see({place:place('z')});
    assert.equal(b.at,1);assert.equal(b.entry.place.file,'z');assert.equal(b.back().place.file,'x');
});
test('the start screen and file drawer lead back; other screens are swapped',()=>{
    const b=browser().see({place:place('x')}).see({place:place('x'),screen:'start'}).see({place:place('x'),screen:'gallery'});
    assert.deepEqual(b.entry.stack,['start','gallery']);
    b.see({place:place('x')});
    assert.equal(b.at,0);
    b.see({place:place('x'),screen:'files'}).see({place:place('x'),screen:'dialog'}).see({place:place('x'),screen:'files'});
    assert.equal(b.at,1);
    b.see({place:place('x'),screen:'tool'}).see({place:place('x'),screen:'settings'});
    assert.deepEqual(b.entry.stack,['files','settings']);
});
test('closing the screen a link opened stays on the page',()=>{
    const b=browser().see({place:place('x'),screen:'repo'}).see({place:place('x')});
    assert.equal(b.at,0);assert.equal(b.length,1);assert.deepEqual(b.entry.stack,[]);
    const c=browser().see({place:place('x'),screen:'start'}).see({place:place('x'),screen:'gallery'}).see({place:place('x')});
    assert.equal(c.at,0);assert.deepEqual(c.entry.stack,[]);
});
test('on a phone, code is one step from the preview however often they are switched',()=>{
    const show=value=>({place:place('x',{show:value})});
    const b=browser().see(show('preview')).see(show('code')).see(show('preview')).see(show('code'));
    assert.equal(b.at,1);assert.equal(b.length,2);
    assert.equal(b.back().place.show,'preview');
});
test('Back passes over deleted plugins and dialogs that cannot reopen',()=>{
    const entry=(index,stack=[])=>({index,place:place('x'),stack});
    const yes=()=>true,no=()=>false;
    assert.ok(planVisit(entry(2),entry(1),yes).show);
    assert.equal(planVisit(entry(2),entry(1),no).go,-1);
    assert.deepEqual(planVisit(entry(1),entry(0),no),{stay:true});
    assert.deepEqual(planVisit(entry(1),entry(2,['dialog']),yes),{go:-1,returning:true});
    assert.ok(planVisit(entry(1),entry(2,['gallery']),yes).show);
});
test('addresses keep the file and any screen worth reopening',()=>{
    assert.deepEqual(entryQuery({place:place('x'),stack:[]}),{sample:'a/one',size:'full',section:'blade',file:'x'});
    assert.equal(entryQuery({place:place('x',{repo:'acme/widgets'}),stack:['repo']}).repo,'acme/widgets');
    assert.equal(entryQuery({place:place('x',{repo:'acme/widgets'}),stack:[]}).repo,undefined);
    assert.equal(entryQuery({place:place('x'),stack:['start','gallery']}).screen,'gallery');
    assert.equal(entryQuery({place:place('x'),stack:['dialog']}).screen,undefined);
});
test('history written by something else is ignored',()=>{
    assert.equal(readEntry(null),null);assert.equal(readEntry({studio:{index:'1'}}),null);
    assert.deepEqual(readEntry({studio:{index:1,place:{},stack:['gallery','nonsense']}}).stack,['gallery']);
});
