import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { buildExpoQrSvg, isExpoGoLink, normalizeExpoLink } from './expoQr.js';

describe('Expo Go QR helpers', () => {
  test('trims pasted links', () => {
    assert.equal(normalizeExpoLink('  exps://demo.on.expo.app  '), 'exps://demo.on.expo.app');
  });

  test('accepts exp and exps links only', () => {
    assert.equal(isExpoGoLink('exp://192.168.1.10:8081'), true);
    assert.equal(isExpoGoLink('exps://demo.on.expo.app'), true);
    assert.equal(isExpoGoLink('https://example.com'), false);
    assert.equal(isExpoGoLink('exp://'), false);
    assert.equal(isExpoGoLink(''), false);
  });

  test('builds an SVG QR code for a valid link', () => {
    const svg = buildExpoQrSvg('exp://192.168.1.10:8081');
    assert.match(svg, /^<svg /);
    assert.match(svg, /<path /);
    assert.equal(buildExpoQrSvg('not-a-link'), '');
  });
});
