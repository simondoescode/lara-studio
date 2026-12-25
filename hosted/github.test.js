import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { mergeImport, readImport, usesFramework } from './archives.js';
import { findPlugins } from './discover.js';
import { downloadPlugins, parseRepository, repositoryUrl, scanRepository } from './github.js';

const blob = (path, size = 10, mode = '100644') => ({ type: 'blob', path, size, mode });
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });

test('repository addresses in every common form', () => {
    const root = { owner: 'acme', repo: 'widgets', ref: 'HEAD', path: '' };
    for (const input of ['acme/widgets', ' https://github.com/acme/widgets ', 'github.com/acme/widgets/', 'http://www.github.com/acme/widgets.git',
        'git@github.com:acme/widgets.git', 'https://github.com/acme/widgets?tab=readme', 'https://github.com/acme/widgets/issues/4']) {
        assert.deepEqual(parseRepository(input), root, input);
    }
    assert.deepEqual(parseRepository('acme/widgets/plugins/clock'), { ...root, path: 'plugins/clock' });
    assert.deepEqual(parseRepository('https://github.com/acme/widgets/tree/main/my%20plugins'),
        { owner: 'acme', repo: 'widgets', segments: ['main', 'my plugins'] });
    for (const input of ['', 'widgets', 'https://gitlab.com/acme/widgets', 'https://github.com/acme', 'https://github.com.evil.test/a/b',
        'acme/..', 'https://evil.test/github.com/a/b', 'javascript:alert(1)/x', 'acme/widgets/../x', 'https://github.com/a/b/tree/%E0%A4%A']) {
        assert.throws(() => parseRepository(input), /GitHub address/, input);
    }
});

test('finds each plugin folder, its layouts and samples', () => {
    const { plugins, liquid } = findPlugins([
        blob('README.md'), blob('clock/src/full.blade.php'), blob('clock/src/quadrant.blade.php'), blob('clock/src/settings.yml'),
        blob('clock/src/notes.txt'), blob('clock/fixtures/busy day.json'), blob('clock/fixtures/busy-day.json'),
        blob('rail/full.blade.php'), blob('rail/fixtures/a.json'), blob('rail/fixtures/deep/b.json'), blob('rail/transform.js'),
        blob('vendor/x/full.blade.php'), blob('linked/full.blade.php', 10, '120000'), blob('old/full.liquid'), { type: 'tree', path: 'rail' },
    ], '', 'widgets');
    assert.deepEqual(plugins.map(plugin => [plugin.path, plugin.name, plugin.samples]), [['clock/src', 'clock', 2], ['rail', 'rail', 1]]);
    assert.deepEqual(plugins[0].layouts, ['full', 'quadrant']);
    assert.deepEqual(plugins[0].files.map(file => file.name),
        ['full.blade.php', 'quadrant.blade.php', 'settings.yml', 'fixtures/busy-day.json', 'fixtures/busy-day-2.json']);
    assert.equal(liquid, 1);
    assert.equal(findPlugins([blob('src/full.blade.php')], '', 'widgets').plugins[0].name, 'widgets');
    const tree = [blob('a/full.blade.php'), blob('ab/full.blade.php')];
    assert.deepEqual(findPlugins(tree, 'a', 'w').plugins.map(plugin => plugin.path), ['a']);
    assert.deepEqual(findPlugins(tree, 'a/full.blade.php', 'w').plugins.map(plugin => plugin.path), ['a']);
});

test('branch names containing slashes are resolved', async () => {
    const seen = [];
    const scan = await scanRepository('https://github.com/acme/widgets/tree/feature/new/rail', { fetcher: async url => {
        seen.push(url);
        return url.includes('feature%2Fnew?') ? json({ tree: [blob('rail/full.blade.php'), blob('full.blade.php')] }) : json({}, 404);
    } });
    assert.equal(seen.length, 2);
    assert.deepEqual([scan.ref, scan.path, scan.plugins.length], ['feature/new', 'rail', 1]);
    assert.equal(repositoryUrl({ ...scan, path: 'rail' }), 'https://github.com/acme/widgets/tree/feature/new/rail');
    assert.equal(repositoryUrl({ owner: 'a', repo: 'b', ref: 'HEAD', path: '' }), 'https://github.com/a/b');
});

test('failures explain what to do next', async () => {
    const scan = response => scanRepository('acme/widgets', { fetcher: async () => { if (response instanceof Error) throw response; return response; } });
    await assert.rejects(scan(json({}, 404)), /private repository/);
    await assert.rejects(scan(json({}, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1800000000' })), /limited number.*Try again after/);
    await assert.rejects(scan(json({}, 403)), /did not allow/);
    await assert.rejects(scan(json({}, 409)), /empty/);
    await assert.rejects(scan(json({}, 500)), /error 500/);
    await assert.rejects(scan(new TypeError('Failed to fetch')), /Could not reach GitHub/);
});

test('downloaded plugins pass through the ZIP importer and keep their source', async () => {
    const scan = { owner: 'acme', repo: 'widgets', ref: 'HEAD', ...findPlugins([
        blob('one/clock/full.blade.php'), blob('two/clock/full.blade.php'), blob('one/clock/fixtures/a.json')], '', 'widgets') };
    const urls = [];
    const fetcher = async (url, options) => { urls.push(url); assert.equal(options.credentials, 'omit'); return new Response(url.endsWith('.json') ? '{"a":1}' : '<x-trmnl::view />'); };
    const { archive, sources } = await downloadPlugins(scan, scan.plugins, { fetcher });
    assert.deepEqual(Object.entries(sources).map(([key, source]) => [key, source.path]), [['clock', 'one/clock'], ['clock-2', 'two/clock']]);
    assert.ok(urls.includes('https://raw.githubusercontent.com/acme/widgets/HEAD/one/clock/full.blade.php'));
    const items = readImport(archive, 'x.zip');
    assert.equal(items.length, 2);
    assert.ok(usesFramework(items[0].files));
    const { keys, sample } = mergeImport({ 'clock/full.blade.php': new Uint8Array() }, items.filter(item => item.name === 'clock'));
    assert.deepEqual([keys, sample], [['clock-2'], 'clock-2/a']);
    await assert.rejects(downloadPlugins(scan, []), /at least one/);
    await assert.rejects(downloadPlugins(scan, scan.plugins, { fetcher: async () => new Response('', { status: 404 }) }), /Could not download/);
    await assert.rejects(downloadPlugins(scan, scan.plugins, { fetcher: async () => new Response(new Uint8Array(900001)) }), /900 KB/);
});

test('a ZIP downloaded from GitHub opens every plugin and ignores unrelated files', () => {
    const file = strToU8('<div></div>');
    const items = readImport(zipSync({
        'widgets-main/.github/workflows/ci.yml': file, 'widgets-main/app/[id].js': file, 'widgets-main/README.md': file,
        'widgets-main/plugins/clock/full.blade.php': file, 'widgets-main/plugins/clock/fixtures/day.json': strToU8('{}'),
        'widgets-main/plugins/rail/src/full.blade.php': file, 'widgets-main/plugins/rail/fixtures/day.json': strToU8('{}'),
    }), 'widgets-main.zip');
    assert.deepEqual(items.map(item => [item.name, Object.keys(item.files)]),
        [['clock', ['full.blade.php', 'fixtures/day.json']], ['rail', ['full.blade.php', 'fixtures/day.json']]]);
    const single = readImport(zipSync({ 'widgets-main/.gitignore': file, 'widgets-main/full.blade.php': file, 'widgets-main/extra.txt': file }), 'my-widget.zip');
    assert.deepEqual([single[0].name, Object.keys(single[0].files)], ['my-widget', ['full.blade.php', 'extra.txt']]);
    assert.throws(() => readImport(zipSync({ 'full.blade.php': file, '../up.txt': file }), 'x.zip'), /unsupported file path/);
    assert.throws(() => readImport(zipSync({ 'full.blade.php': file, 'bad(name).txt': file }), 'x.zip'), /unsupported file path/);
    assert.throws(() => readImport(zipSync({ 'a/full.liquid': file }), 'x.zip'), /Liquid/);
    assert.throws(() => readImport(zipSync({ 'a.txt': file }), 'x.zip'), /full\.blade\.php/);
});
