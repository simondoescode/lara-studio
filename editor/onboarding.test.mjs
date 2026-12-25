import test from 'node:test';
import assert from 'node:assert/strict';
import {checklistSteps,completeStep,importSummary,moveSource,restoreChecklist,shareAddress} from './onboarding.mjs';

test('checklist survives reloads and ignores unknown or repeated steps',()=>{
    assert.deepEqual(restoreChecklist(null),{done:[],hidden:false});
    assert.deepEqual(restoreChecklist(null,true),{done:[],hidden:true});
    assert.deepEqual(restoreChecklist('not json'),{done:[],hidden:false});
    let state=restoreChecklist(JSON.stringify({done:['export','gone','edit'],hidden:false}),true);
    assert.deepEqual(state,{done:['edit','export'],hidden:false});
    assert.equal(completeStep(state,'edit'),state);
    assert.equal(completeStep(state,'gone'),state);
    for(const {id} of checklistSteps)state=completeStep(state,id);
    assert.equal(state.done.length,checklistSteps.length);
});
test('share links open the same plugin again',()=>{
    const href='https://studio.test/lara-studio/?sample=a/b&file=c';
    assert.equal(shareAddress({owner:'acme',repo:'widgets',ref:'HEAD',path:'plugins/clock'},href),'https://studio.test/lara-studio/?repo=acme/widgets/plugins/clock');
    assert.equal(shareAddress({owner:'acme',repo:'widgets',ref:'HEAD',path:''},href),'https://studio.test/lara-studio/?repo=acme/widgets');
    const link=shareAddress({owner:'acme',repo:'widgets',ref:'fix/one & two',path:'a'},href);
    assert.equal(new URL(link).searchParams.get('repo'),'https://github.com/acme/widgets/tree/fix/one & two/a');
});
test('plugin sources follow rename, duplicate and delete',()=>{
    const sources={a:{repo:'x'}};
    assert.deepEqual(moveSource(sources,'a','b'),{b:{repo:'x'}});
    assert.deepEqual(moveSource(sources,'a','b',true),{a:{repo:'x'},b:{repo:'x'}});
    assert.deepEqual(moveSource(sources,'a'),{});
    assert.equal(moveSource(sources,'c','d'),sources);
});
test('import summary points out missing sample data',()=>{
    assert.deepEqual(importSummary([{key:'clock',needsData:false}]),{needsData:false,message:'Imported clock.'});
    assert.match(importSummary([{key:'clock',needsData:true}]).message,/It has no sample data/);
    assert.match(importSummary([{key:'a',needsData:true},{key:'b'}]).message,/2 plugins\. a has no sample data/);
    assert.equal(importSummary([{key:'a'},{key:'b'}]).message,'Imported 2 plugins.');
});
