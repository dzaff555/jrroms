import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidProfileBackgroundDataUrl,
  parseProfileBackgroundDataUrl,
  MAX_PROFILE_BACKGROUND_LENGTH,
} from '../src/lib/profile/background.ts';

test('profile backgrounds accept supported raster image data URLs', () => {
  for (const mimeType of ['image/jpeg', 'image/png', 'image/webp']) {
    assert.equal(isValidProfileBackgroundDataUrl(`data:${mimeType};base64,AAAA`), true);
  }
});

test('profile backgrounds reject SVG, malformed data, and oversized payloads', () => {
  assert.equal(isValidProfileBackgroundDataUrl('data:image/svg+xml;base64,AAAA'), false);
  assert.equal(isValidProfileBackgroundDataUrl('https://example.test/background.png'), false);
  assert.equal(
    isValidProfileBackgroundDataUrl(`data:image/png;base64,${'A'.repeat(MAX_PROFILE_BACKGROUND_LENGTH)}`),
    false
  );
});

test('profile background parser returns a normalized MIME type and image payload', () => {
  assert.deepEqual(parseProfileBackgroundDataUrl('data:IMAGE/PNG;base64,AA=='), {
    mimeType: 'image/png',
    base64: 'AA==',
  });
});
