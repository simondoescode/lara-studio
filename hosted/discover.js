const layouts = ['full', 'half_horizontal', 'half_vertical', 'quadrant', 'shared'];
const recognised = new Set([
    ...layouts.map(name => name + '.blade.php'), 'settings.yml',
    ...['js', 'php', 'py', 'rb'].map(extension => 'transform.' + extension),
]);
// Folders that describe a repository's structure rather than the plugin inside it.
const structural = new Set(['src', 'views', 'resources', 'trmnl', 'larapaper', 'plugin']);
export const maxFileBytes = 900000;
// A picture that is too large is left out; it should not stop the plugin from opening.
const pictures = {
    icon: { names: ['icon.svg', 'icon.png', 'icon.webp', 'icon.jpg'], limit: 100000 },
    thumbnail: { names: ['thumbnail.png', 'thumbnail.webp', 'thumbnail.jpg'], limit: 500000 },
};
const maxFixtures = 40;

const directoryOf = path => path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
const nameOf = path => path.slice(path.lastIndexOf('/') + 1);
const within = (path, root) => !root || path === root || path.startsWith(root + '/');

function pluginName(directory, repo) {
    return directory.split('/').filter(part => part && !structural.has(part.toLowerCase())).at(-1) ?? repo;
}

/** Finds plugin folders in a repository listing. Entries use the shape of GitHub’s tree API. */
export function findPlugins(tree, path, repo) {
    const files = tree.filter(entry => entry.type === 'blob' && entry.mode !== '120000');
    // A link to a file opens the plugin that contains it.
    const root = files.some(entry => entry.path === path) ? directoryOf(path) : path;
    const plugins = [];
    for (const entry of files) {
        if (nameOf(entry.path) !== 'full.blade.php' || !within(entry.path, root) || /(^|\/)(vendor|node_modules)\//.test(entry.path)) continue;
        const directory = directoryOf(entry.path);
        const sources = files.filter(file => directoryOf(file.path) === directory && recognised.has(nameOf(file.path)))
            .map(file => ({ path: file.path, name: nameOf(file.path), size: file.size ?? 0 }));
        const found = {};
        for (const [kind, { names, limit }] of Object.entries(pictures)) {
            const file = names.map(name => files.find(entry => entry.path === (directory ? directory + '/' : '') + name)).find(entry => entry && (entry.size ?? 0) <= limit);
            if (!file) continue;
            found[kind] = file.path;
            sources.push({ path: file.path, name: nameOf(file.path), size: file.size ?? 0 });
        }
        const inside = base => files.filter(file => directoryOf(file.path) === (base ? base + '/' : '') + 'fixtures' && file.path.endsWith('.json'));
        let samples = inside(directory);
        // trmnlp keeps templates in src/ with everything else beside it.
        if (!samples.length && nameOf(directory) === 'src') samples = inside(directoryOf(directory));
        const taken = new Set();
        for (const file of samples.slice(0, maxFixtures)) {
            const base = nameOf(file.path).slice(0, -5).replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'sample';
            let name = base;
            for (let count = 2; taken.has(name); count++) name = base + '-' + count;
            taken.add(name);
            sources.push({ path: file.path, name: 'fixtures/' + name + '.json', size: file.size ?? 0 });
        }
        plugins.push({
            path: directory, name: pluginName(directory, repo), files: sources, ...found,
            layouts: layouts.filter(name => name !== 'shared' && sources.some(file => file.name === name + '.blade.php')),
            samples: taken.size,
            tooLarge: sources.some(file => file.size > maxFileBytes),
        });
    }
    const liquid = files.filter(entry => within(entry.path, root) && nameOf(entry.path) === 'full.liquid').length;
    return { plugins: plugins.sort((a, b) => a.path.localeCompare(b.path)), liquid };
}
