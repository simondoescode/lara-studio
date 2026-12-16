import test from 'node:test';
import assert from 'node:assert/strict';
import { migrationPlan, migrationTarget } from './migrate.js';

test('maps saved data from the old Pages path to the new one', () => {
    assert.equal(migrationTarget('larapaper-preview:/larapaper-plugins/'), 'larapaper-preview:/lara-studio/');
    assert.equal(migrationTarget('larapaper-assets:/larapaper-plugins/index.html'), 'larapaper-assets:/lara-studio/index.html');
    assert.equal(migrationTarget('larapaper-visual-tests:/larapaper-plugins/'), 'larapaper-visual-tests:/lara-studio/');
    assert.equal(migrationTarget('larapaper-preview:/other/'), null);
    assert.equal(migrationTarget('something-else:/larapaper-plugins/'), null);
});

test('only copies into databases that do not exist yet, and only on the new path', () => {
    const existing = ['larapaper-preview:/larapaper-plugins/', 'larapaper-assets:/larapaper-plugins/', 'larapaper-assets:/lara-studio/'];
    assert.deepEqual(migrationPlan(existing, '/lara-studio/'), [
        { source: 'larapaper-preview:/larapaper-plugins/', target: 'larapaper-preview:/lara-studio/' },
    ]);
    assert.deepEqual(migrationPlan(existing, '/'), []);
    assert.deepEqual(migrationPlan(existing, '/larapaper-plugins/'), []);
});
