import test from 'node:test';
import assert from 'node:assert/strict';
import { getProfileImageVersion } from '../src/lib/profile/image-version.ts';

test('profile image versions normalize Date objects and ISO strings to the same cache key', () => {
  const isoVersion = '2026-11-27T09:39:41.875Z';
  const expectedVersion = String(Date.parse(isoVersion));

  assert.equal(getProfileImageVersion(new Date(isoVersion)), expectedVersion);
  assert.equal(getProfileImageVersion(isoVersion), expectedVersion);
});

test('profile image versions preserve unparseable version identifiers', () => {
  assert.equal(getProfileImageVersion('legacy-version'), 'legacy-version');
});
