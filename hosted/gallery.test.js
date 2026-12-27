import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPlugins } from './discover.js';
import { rawUrl, readGallery } from './github.js';
import { restoreMovedExamples } from './moved.js';

const calendar = {
    path: 'plugins/family-calendar', name: 'family-calendar', title: 'Family Calendar', description: 'Events.', categories: ['calendar'], author: 'acme',
    icon: 'plugins/family-calendar/icon.svg', thumbnail: '../secret.png', layouts: ['full'], samples: 1,
    files: ['full.blade.php', 'fixtures/a.json', 'icon.svg'].map(name => ({ path: 'plugins/family-calendar/' + name, name, size: 9 })),
};
const serve = index => async url => new Response(url.endsWith('/index.json') ? JSON.stringify(index) : url.endsWith('.json') ? '{}' : 'x');

test('the gallery index is read like a repository and unusable entries are left out', async () => {
    const outside = { ...calendar, files: [{ path: 'plugins/other/full.blade.php', name: 'full.blade.php' }] };
    const climbing = { ...calendar, files: [{ path: 'plugins/family-calendar/../x', name: '../x' }] };
    const gallery = await readGallery({ fetcher: serve({ version: 1, plugins: [calendar, outside, climbing, null, {}] }) });
    assert.equal(gallery.plugins.length, 1);
    assert.deepEqual([gallery.plugins[0].icon, gallery.plugins[0].thumbnail], [calendar.icon, null]);
    assert.equal(rawUrl(gallery, calendar.icon), 'https://raw.githubusercontent.com/simondoescode/lara-studio-plugins/HEAD/plugins/family-calendar/icon.svg');
});

test('gallery failures say what to do', async () => {
    await assert.rejects(readGallery({ fetcher: serve({ version: 2, plugins: [] }) }), /newer version/);
    await assert.rejects(readGallery({ fetcher: async () => new Response('', { status: 404 }) }), /unavailable/);
    await assert.rejects(readGallery({ fetcher: async () => { throw new TypeError('offline'); } }), /Check your connection/);
});

test('repositories can carry an icon and thumbnail for each plugin', () => {
    const blob = (path, size = 10) => ({ type: 'blob', path, size, mode: '100644' });
    const [first, second] = findPlugins([blob('a/full.blade.php'), blob('a/icon.png'), blob('a/thumbnail.webp'), blob('icon.svg'),
        blob('b/full.blade.php'), blob('b/icon.svg', 100001)], '', 'widgets').plugins;
    assert.deepEqual([first.icon, first.thumbnail], ['a/icon.png', 'a/thumbnail.webp']);
    assert.deepEqual(first.files.map(file => file.name), ['full.blade.php', 'icon.png', 'thumbnail.webp']);
    assert.deepEqual([second.icon, second.tooLarge], [undefined, false]);
});

test('unsaved edits to an example that moved get their files back', async () => {
    const options = { fetcher: serve({ version: 1, plugins: [calendar] }) };
    const drafts = async () => ({ 'family-calendar/full.blade.php': { text: 'mine' } });
    const restored = await restoreMovedExamples({ 'clock/full.blade.php': 1 }, drafts, options);
    assert.deepEqual(Object.keys(restored).sort(), calendar.files.map(file => 'family-calendar/' + file.name).sort());
    const unused = { fetcher: () => assert.fail('Nothing should be downloaded') };
    assert.equal(await restoreMovedExamples({ 'family-calendar/full.blade.php': 1 }, drafts, unused), null);
    assert.equal(await restoreMovedExamples({}, async () => ({ 'clock/full.blade.php': {} }), unused), null);
});

test('an example that was renamed in the gallery comes back under its old names', async () => {
    const energy = { ...calendar, path: 'plugins/energy-dashboard', name: 'energy-dashboard', icon: null, thumbnail: null,
        files: ['full.blade.php', 'fixtures/normal.json', 'fixtures/some-missing.json'].map(name => ({ path: 'plugins/energy-dashboard/' + name, name, size: 9 })) };
    const drafts = async () => ({ 'example-energy-dashboard/fixtures/missing.json': { text: '{}' } });
    const restored = await restoreMovedExamples({}, drafts, { fetcher: serve({ version: 1, plugins: [calendar, energy] }) });
    assert.deepEqual(Object.keys(restored).sort(), ['fixtures/missing.json', 'fixtures/normal.json', 'full.blade.php'].map(name => 'example-energy-dashboard/' + name));
});
