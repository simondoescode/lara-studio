import { downloadPlugins, readGallery } from './github.js';

// These plugins shipped with Studio before they moved to the plugin gallery: workspace folder => gallery name.
const moved = {
    'family-calendar': 'family-calendar',
    'google-photos': 'google-photos',
    'home-assistant': 'home-assistant',
    'example-daily-brief': 'daily-brief',
    'example-energy-dashboard': 'energy-dashboard',
};
const renamed = { 'example-energy-dashboard/fixtures/some-missing.json': 'example-energy-dashboard/fixtures/missing.json' };

/** Unsaved edits to an example that was never saved have no files to belong to, so bring its files back. */
export async function restoreMovedExamples(files, readDrafts, options) {
    const drafts = Object.keys(await readDrafts());
    const missing = Object.keys(moved).filter(key => drafts.some(id => id.startsWith(key + '/')) && !Object.keys(files).some(path => path.startsWith(key + '/')));
    if (!missing.length) return null;
    const gallery = await readGallery(options);
    const plugins = missing.flatMap(key => gallery.plugins.filter(plugin => plugin.name === moved[key]).map(plugin => ({ ...plugin, name: key })));
    if (!plugins.length) return null;
    const restored = (await downloadPlugins(gallery, plugins, options)).files;
    return Object.fromEntries(Object.entries(restored).map(([path, bytes]) => [renamed[path] ?? path, bytes]));
}
