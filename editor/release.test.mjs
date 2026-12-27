import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {availableExamples,version,onboardingKey} from './release.mjs';
import {releaseNotes} from '../scripts/release.mjs';
test('release version and onboarding key are consistent',()=>{assert.match(version,/^\d+\.\d+\.\d+(-[\w.]+)?$/);assert.ok(onboardingKey.endsWith('-v1'));});
test('examples only link to available plugins with fixture states',()=>{
    const catalog=[{key:'example-daily-brief',states:[{sample:'example-daily-brief/busy'}]},{key:'example-energy-dashboard',states:[]}];
    assert.equal(availableExamples(catalog).length,1);
    assert.equal(availableExamples(catalog)[0].plugin,catalog[0]);
    assert.deepEqual(availableExamples([]),[]);
});
test('the current version has release notes in the changelog',()=>{
    assert.ok(releaseNotes(readFileSync(new URL('../CHANGELOG.md',import.meta.url),'utf8'),version));
});
test('release notes stop at the next version and need an exact match',()=>{
    const log='# Changelog\n\n## Unreleased\n\n- Later\n\n## 1.1.0 — May\n\n### New\n\n- One\n\n## 1.0.0\n\n- Old\n';
    assert.equal(releaseNotes(log,'1.1.0'),'### New\n\n- One');
    assert.equal(releaseNotes(log,'1.0.0'),'- Old');
    assert.throws(()=>releaseNotes(log,'1.1'),/no "## 1\.1"/);
    assert.throws(()=>releaseNotes('## 2.0.0\n\n## 1.0.0\n- Old','2.0.0'),/empty/);
});
