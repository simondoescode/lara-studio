import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0h1"/></svg>';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const base64 = value => Buffer.from(value).toString('base64');

function plugin(t) {
    const directory = realpathSync(mkdtempSync(join(tmpdir(), 'larapaper-media-')));
    t.after(() => rmSync(directory, { recursive: true, force: true }));
    return directory;
}
function save(directory, request) {
    const result = spawnSync('php', ['-r', `
        require 'renderer/plugins.php';
        savePluginDetails($argv[1], json_decode(stream_get_contents(STDIN), true));
        echo json_encode(['icon' => previewIconData($argv[1])]);
    `, directory], { cwd: root, input: JSON.stringify(request), encoding: 'utf8' });
    return JSON.parse(result.stdout);
}

test('an icon can be added, replaced by another type and removed', t => {
    const directory = plugin(t);
    assert.equal(save(directory, { icon: base64(svg) }).icon, 'data:image/svg+xml;base64,' + base64(svg));
    assert.match(save(directory, { icon: base64(png), thumbnail: base64(png) }).icon, /^data:image\/png/);
    assert.deepEqual(readdirSync(directory).sort(), ['icon.png', 'thumbnail.png']);
    assert.equal(save(directory, { icon: null }).icon, null);
    assert.deepEqual(readdirSync(directory), ['thumbnail.png']);
});

test('unsafe or unknown images are refused without changing anything', t => {
    const directory = plugin(t);
    save(directory, { icon: base64(svg) });
    for (const icon of ['<svg><script>1</script></svg>', '<svg onload="x()"></svg>', '<svg><image href="https://example.com/a"/></svg>', 'GIF89a', '']) {
        assert.match(save(directory, { icon: base64(icon) }).error, /Choose an SVG/, icon);
    }
    assert.match(save(directory, { icon: null, thumbnail: base64(svg) }).error, /thumbnail/);
    assert.match(save(directory, { icon: base64(Buffer.concat([png, Buffer.alloc(100001)])) }).error, /under 100 KB/);
    assert.equal(readFileSync(join(directory, 'icon.svg'), 'utf8'), svg);
});

test('settings are saved only over the version that was read', t => {
    const directory = plugin(t);
    const path = join(directory, 'settings.yml');
    const revision = text => createHash('sha256').update(text).digest('hex');
    assert.equal(save(directory, { settings: { content: 'name: A\n', revision: null } }).error, undefined);
    assert.match(save(directory, { icon: base64(svg), settings: { content: 'name: B\n', revision: revision('older') } }).error, /changed since/);
    assert.equal(readFileSync(path, 'utf8'), 'name: A\n');
    assert.equal(existsSync(join(directory, 'icon.svg')), false);
    save(directory, { settings: { content: 'name: B\n', revision: revision('name: A\n') } });
    assert.equal(readFileSync(path, 'utf8'), 'name: B\n');
});

test('linked files are neither shown nor followed', t => {
    const directory = plugin(t);
    const outside = join(plugin(t), 'secret.svg');
    writeFileSync(outside, svg);
    symlinkSync(outside, join(directory, 'icon.svg'));
    assert.equal(save(directory, {}).icon, null);
    save(directory, { icon: base64(png) });
    assert.equal(readFileSync(outside, 'utf8'), svg);
    assert.deepEqual(readdirSync(directory), ['icon.png']);
});
