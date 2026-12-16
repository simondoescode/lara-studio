// The repository was renamed from larapaper-plugins to lara-studio, which moved the
// hosted editor from /larapaper-plugins/ to /lara-studio/ on the same origin. Browser
// databases are named after the page path, so copy any saved data from the old path once.
const previousBase = '/larapaper-plugins/';
const currentBase = '/lara-studio/';
const prefixes = ['larapaper-preview:', 'larapaper-visual-tests:', 'larapaper-assets:'];
const doneKey = 'lara-studio-migrated-from-larapaper-plugins';

export function migrationTarget(name) {
    for (const prefix of prefixes) {
        if (name.startsWith(prefix + previousBase)) return prefix + currentBase + name.slice((prefix + previousBase).length);
    }
    return null;
}

export function migrationPlan(existing, pathname) {
    if (!pathname.startsWith(currentBase)) return [];
    const names = new Set(existing);
    return existing
        .map(source => ({ source, target: migrationTarget(source) }))
        .filter(({ target }) => target && !names.has(target));
}

const done = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

async function copyDatabase(idb, source, target) {
    const from = await done(idb.open(source));
    try {
        const stores = [];
        for (const name of from.objectStoreNames) {
            const store = from.transaction(name).objectStore(name);
            const [keys, values] = await Promise.all([done(store.getAllKeys()), done(store.getAll())]);
            stores.push({ name, keyPath: store.keyPath, autoIncrement: store.autoIncrement, keys, values });
        }
        const open = idb.open(target, from.version);
        let created = false;
        open.onupgradeneeded = event => {
            // Only fill a database this call created; never write into one the app already uses.
            created = event.oldVersion === 0;
            if (!created) return;
            for (const { name, keyPath, autoIncrement } of stores) {
                open.result.createObjectStore(name, keyPath === null ? { autoIncrement } : { keyPath, autoIncrement });
            }
        };
        const to = await done(open);
        try {
            if (created && stores.length) await new Promise((resolve, reject) => {
                const tx = to.transaction(stores.map(store => store.name), 'readwrite');
                for (const { name, keyPath, keys, values } of stores) {
                    const store = tx.objectStore(name);
                    values.forEach((value, index) => keyPath === null ? store.put(value, keys[index]) : store.put(value));
                }
                tx.oncomplete = resolve;
                tx.onabort = () => reject(tx.error ?? new Error('Copy aborted.'));
            });
        } catch (error) {
            // Remove the partial copy so the next visit can try again.
            to.close();
            await done(idb.deleteDatabase(target)).catch(() => {});
            throw error;
        }
        to.close();
    } finally {
        from.close();
    }
}

export async function migrateFromPreviousPath({ idb = globalThis.indexedDB, storage = globalThis.localStorage, pathname = globalThis.location?.pathname ?? '' } = {}) {
    try {
        if (!idb?.databases || storage?.getItem(doneKey)) return;
        const plan = migrationPlan((await idb.databases()).map(item => item.name).filter(Boolean), pathname);
        for (const { source, target } of plan) await copyDatabase(idb, source, target);
        if (pathname.startsWith(currentBase)) storage?.setItem(doneKey, new Date().toISOString());
    } catch (error) {
        // Never block the editor: the old data stays where it was.
        console.warn('Could not copy saved data from the previous address.', error);
    }
}
