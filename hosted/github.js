import { workspaceBackup } from './archives.js';
import { findPlugins, maxFileBytes } from './discover.js';

const maxTotalBytes = 8 * 1024 * 1024;
export const maxSelection = 20;

const example = 'Enter a GitHub address such as https://github.com/owner/repository or owner/repository.';

function decode(part) {
    try { return decodeURIComponent(part); } catch { throw new Error(example); }
}

/** Accepts repository, folder, branch and file addresses, SSH remotes and owner/repository. */
export function parseRepository(input) {
    const text = String(input ?? '').trim();
    let parts;
    let linked = true;
    const ssh = text.match(/^git@github\.com:(.+)$/i);
    if (ssh) parts = ssh[1].split('/');
    else if (/^(https?:\/\/)?(www\.)?github\.com\//i.test(text)) {
        const url = new URL(/^https?:/i.test(text) ? text : 'https://' + text);
        parts = url.pathname.split('/');
    } else if (/^[a-z0-9-]+\/[\w.-]+(\/|$)/i.test(text) && !text.includes(':')) {
        parts = text.split('/');
        linked = false;
    } else throw new Error(example);
    const [owner, name, kind, ...rest] = parts.filter(Boolean).map(decode);
    const repo = name?.replace(/\.git$/i, '');
    if (!owner || !repo || !/^[a-z0-9-]{1,39}$/i.test(owner) || !/^[\w.-]{1,100}$/.test(repo) || /^\.{1,2}$/.test(repo)) throw new Error(example);
    const segments = !kind ? [] : linked ? (['tree', 'blob'].includes(kind) ? rest : []) : [kind, ...rest];
    if (segments.some(part => part === '.' || part === '..')) throw new Error(example);
    // A link does not say where a branch name ends and the path begins, so keep both for scanning.
    return linked && segments.length
        ? { owner, repo, segments }
        : { owner, repo, ref: 'HEAD', path: segments.join('/') };
}

function candidates(target) {
    if (!target.segments) return [{ ref: target.ref, path: target.path }];
    return target.segments.slice(0, 4).map((_, index) => ({
        ref: target.segments.slice(0, index + 1).join('/'),
        path: target.segments.slice(index + 1).join('/'),
    }));
}

function failure(response, target) {
    const slug = target.owner + '/' + target.repo;
    if (response.status === 404) {
        return new Error('Could not find ' + slug + ' on GitHub. Check the address. For a private repository, clone it and use Open folder, or import a ZIP.');
    }
    if (response.status === 403 || response.status === 429) {
        const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
        const limited = response.status === 429 || response.headers.get('x-ratelimit-remaining') === '0';
        if (limited) {
            const time = reset ? ' Try again after ' + new Date(reset).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ',' : ' Try again later,';
            return new Error('GitHub allows a limited number of requests an hour without signing in, and this connection has used them.' + time + ' or download the repository and import a ZIP.');
        }
        return new Error('GitHub did not allow access to ' + slug + '.');
    }
    if (response.status === 409) return new Error(slug + ' is empty.');
    return new Error('GitHub could not list ' + slug + ' (error ' + response.status + '). Try again shortly.');
}

async function get(url, options, fetcher) {
    try {
        return await fetcher(url, { ...options, credentials: 'omit', referrerPolicy: 'no-referrer' });
    } catch (error) {
        if (error.name === 'AbortError') throw error;
        throw new Error('Could not reach GitHub. Check your connection and try again.');
    }
}

export async function scanRepository(input, { signal, fetcher = globalThis.fetch.bind(globalThis) } = {}) {
    const target = parseRepository(input);
    let response;
    for (const { ref, path } of candidates(target)) {
        response = await get('https://api.github.com/repos/' + target.owner + '/' + target.repo + '/git/trees/'
            + encodeURIComponent(ref) + '?recursive=1', { signal, headers: { Accept: 'application/vnd.github+json' } }, fetcher);
        if (response.status === 404 || response.status === 422) continue;
        if (!response.ok) break;
        const listing = await response.json();
        return {
            owner: target.owner, repo: target.repo, ref, path,
            truncated: Boolean(listing.truncated), ...findPlugins(listing.tree ?? [], path, target.repo),
        };
    }
    throw failure(response, target);
}

const encodePath = path => path.split('/').map(encodeURIComponent).join('/');

function uniqueSlug(name, taken) {
    const base = name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
        .replace(/[^a-z0-9]+/g, '-').slice(0, 50).replace(/^-|-$/g, '') || 'plugin';
    let slug = base;
    for (let count = 2; taken.has(slug); count++) slug = base + '-' + count;
    taken.add(slug);
    return slug;
}

/** Downloads the chosen plugins as a workspace archive, which the importer then validates like any ZIP. */
export async function downloadPlugins(scan, plugins, { signal, fetcher = globalThis.fetch.bind(globalThis) } = {}) {
    if (!plugins.length) throw new Error('Choose at least one plugin.');
    if (plugins.length > maxSelection) throw new Error('Choose up to ' + maxSelection + ' plugins at a time.');
    const taken = new Set();
    const files = {};
    const sources = {};
    const jobs = [];
    for (const plugin of plugins) {
        const slug = uniqueSlug(plugin.name, taken);
        sources[slug] = { owner: scan.owner, repo: scan.repo, ref: scan.ref, path: plugin.path };
        for (const file of plugin.files) jobs.push({ target: slug + '/' + file.name, path: file.path });
    }
    let bytes = 0;
    async function work() {
        for (let job = jobs.shift(); job; job = jobs.shift()) {
            const response = await get('https://raw.githubusercontent.com/' + scan.owner + '/' + scan.repo + '/'
                + encodePath(scan.ref) + '/' + encodePath(job.path), { signal }, fetcher);
            if (!response.ok) throw new Error('Could not download ' + job.path + ' from GitHub (error ' + response.status + ').');
            const content = new Uint8Array(await response.arrayBuffer());
            bytes += content.byteLength;
            if (content.byteLength > maxFileBytes) throw new Error(job.path + ' is larger than 900 KB.');
            if (bytes > maxTotalBytes) throw new Error('These plugins are larger than 8 MB together. Choose fewer.');
            files[job.target] = content;
        }
    }
    await Promise.all(Array.from({ length: 6 }, work));
    return { archive: workspaceBackup(files), sources };
}

export function repositoryUrl({ owner, repo, ref, path }) {
    return 'https://github.com/' + owner + '/' + repo + (ref !== 'HEAD' || path ? '/tree/' + encodePath(ref) + (path ? '/' + encodePath(path) : '') : '');
}
