// Publishes a GitHub release for the version in editor/release.mjs, unless that version already has one.
// The notes are that version's section of CHANGELOG.md.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {version} from '../editor/release.mjs';

export function releaseNotes(changelog, version) {
    const lines=changelog.split(/\r?\n/);
    const start=lines.findIndex(line=>line.startsWith('## ') && line.slice(3).trim().split(/\s+/)[0]===version);
    if (start<0) throw new Error(`CHANGELOG.md has no "## ${version}" section.`);
    const next=lines.findIndex((line,i)=>i>start && line.startsWith('## '));
    const notes=lines.slice(start+1,next<0?undefined:next).join('\n').trim();
    if (!notes) throw new Error(`The "## ${version}" section of CHANGELOG.md is empty.`);
    return notes;
}

function publish() {
    const {GITHUB_REPOSITORY:repo,GITHUB_SHA:sha}=process.env;
    if (!repo || !sha) throw new Error('GITHUB_REPOSITORY and GITHUB_SHA are required.');
    const gh=(args,input)=>execFileSync('gh',args,{encoding:'utf8',input,stdio:['pipe','pipe','inherit']});
    const lines=text=>text.split('\n').filter(Boolean);
    const tag=`v${version}`;
    // Listing includes drafts, so a release someone is still writing is left alone too.
    const released=lines(gh(['api','--paginate',`repos/${repo}/releases`,'--jq','.[].tag_name']));
    if (released.includes(tag)) return console.log(`${tag} is already released. Nothing to publish.`);
    const notes=releaseNotes(readFileSync(new URL('../CHANGELOG.md',import.meta.url),'utf8'),version);
    const tags=lines(gh(['api','--paginate',`repos/${repo}/tags`,'--jq','.[].name']));
    if (tags.includes(tag)) throw new Error(`Tag ${tag} exists without a release. Delete the tag or publish it by hand.`);
    const release={tag_name:tag,target_commitish:sha,name:`Lara Studio ${version}`,body:notes,prerelease:version.includes('-')};
    console.log(`Published ${gh(['api',`repos/${repo}/releases`,'--input','-','--jq','.html_url'],JSON.stringify(release)).trim()}`);
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) publish();
