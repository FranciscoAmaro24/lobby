import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync } from 'node:crypto';
import '../pages/password.js';
const { derive, weakness } = globalThis.LobbyPassword;

// If this fails, everyone's password has stopped working.
test('the key is the same as ever', async () => {
  const want = pbkdf2Sync('caf\u00e9 au lait', 'kiko-lobby:v1:kiko', 600_000, 32, 'sha256').toString('hex');
  assert.equal(await derive(' Kiko', 'cafe\u0301 au lait'), want);
});
test('weak passwords are refused', () => {
  for (const p of ['short', 'aaaaaaaaaaaa', 'kiko12345678']) assert.notEqual(weakness('kiko', p), '');
  assert.equal(weakness('kiko', 'green lamp river'), '');
});
