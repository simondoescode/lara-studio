import test from 'node:test';
import assert from 'node:assert/strict';
import {filterGallery,suggestPlugins,iconTile,readDetails,toBase64,updateDetails} from './plugin-details.mjs';
import {readFields} from './transform-playground.mjs';

const details={description:'Trains near you: live',categories:['travel','life'],author:'acme'};
test('details are added to any kind of settings and read back',()=>{
    for(const source of ['','name: Rail\nstrategy: static\n','- keyname: city\n  name: City\n','name: Rail\ncustom_fields: []\n','# note\nname: Rail\ncustom_fields:\n  - keyname: city\n    name: City\n']){
        const saved=updateDetails(source,details);
        const {title,...rest}=readDetails(saved);
        assert.deepEqual(rest,details,source);
        assert.equal(title,source.includes('Rail')?'Rail':'');
        if(source.includes('city'))assert.ok(saved.includes('keyname: city'));
        if(source.startsWith('#'))assert.ok(saved.startsWith('# note'));
        assert.equal(updateDetails(saved,details),saved);
    }
});
test('changing one detail keeps the others and unknown properties',()=>{
    const source='custom_fields:\n  - keyname: about\n    field_type: author_bio\n    description: Old\n    category: life\n    github_url: https://github.com/acme/rail\n    email_address: a@example.com\n';
    const saved=updateDetails(source,{description:'New',categories:[],author:'acme'});
    assert.match(saved,/github\.com\/acme\/rail/);
    assert.match(saved,/email_address/);
    assert.deepEqual(readDetails(saved),{title:'',description:'New',categories:[],author:'acme'});
    assert.match(updateDetails(source,{description:'Old',categories:['life'],author:'other'}),/github_url: https:\/\/github\.com\/other\n/);
});
test('details are not offered as a setting to fill in',()=>{
    assert.deepEqual(readFields(updateDetails('- keyname: city\n  name: City\n',details)).map(field=>field.key),['city']);
});
test('gallery search matches every word and the category',()=>{
    const plugins=[{title:'Rail',description:'Live trains',author:'acme',categories:['travel']},{title:'Photos',description:'An album',author:'acme',categories:['images']}];
    assert.deepEqual(filterGallery(plugins,'acme live','').map(p=>p.title),['Rail']);
    assert.deepEqual(filterGallery(plugins,'','images').map(p=>p.title),['Photos']);
    assert.equal(filterGallery(plugins,'live','images').length,0);
});
test('icons are encoded for saving',()=>{
    assert.equal(toBase64(new Uint8Array(70000).fill(65)),Buffer.alloc(70000,65).toString('base64'));
    assert.match(iconTile('<path d="M0 0"></path>'),/^<svg [^>]+viewBox="0 0 48 48">.*<path d="M0 0"><\/path><\/g><\/svg>\n$/);
});
test('the start screen suggests examples first and skips plugins already imported',()=>{
    const gallery={owner:'acme',repo:'plugins',plugins:['clock','daily-brief','energy-dashboard','rail'].map(name=>({name,path:'plugins/'+name}))};
    assert.deepEqual(suggestPlugins(gallery,[],3).map(p=>p.name),['daily-brief','energy-dashboard','clock']);
    assert.deepEqual(suggestPlugins(gallery,[undefined,{owner:'acme',repo:'plugins',path:'plugins/daily-brief'}]).map(p=>p.name),['energy-dashboard','clock','rail']);
});
