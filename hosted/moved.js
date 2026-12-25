import { downloadPlugins, readGallery } from './github.js';

// These examples moved from the starter files to the plugin gallery.
const moved = ['family-calendar', 'google-photos', 'home-assistant'];

/** Unsaved edits to an example that was never saved have no files to belong to, so bring its files back. */
export async function restoreMovedExamples(files, readDrafts, options) {
    const drafts = Object.keys(await readDrafts());
    const missing = moved.filter(key => drafts.some(id => id.startsWith(key + '/')) && !Object.keys(files).some(path => path.startsWith(key + '/')));
    if (!missing.length) return null;
    const gallery = await readGallery(options);
    const plugins = gallery.plugins.filter(plugin => missing.includes(plugin.name));
    return plugins.length ? (await downloadPlugins(gallery, plugins, options)).files : null;
}
