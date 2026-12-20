/* Turns a password into the key the server checks. The password itself never leaves the browser. */
(function (root) {
  'use strict';
  const MIN = 10, ROUNDS = 600_000;
  /** Changing anything here makes existing passwords stop working. A new username needs a new key (see rename in src/auth.js). */
  async function derive(username, password) {
    const bytes = t => new TextEncoder().encode(t);
    const key = await crypto.subtle.importKey('raw', bytes(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    const salt = bytes(`kiko-lobby:v1:${username.trim().toLowerCase()}`);
    const out = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, key, 256);
    return [...new Uint8Array(out)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  /** What is wrong with a new password, or ''. */
  function weakness(username, password) {
    if (password.length < MIN) return `Use at least ${MIN} characters. A few words in a row work well.`;
    if (new Set(password).size < 5) return 'Use more different characters.';
    if (password.toLowerCase().includes(username.trim().toLowerCase())) return 'Leave your username out of the password.';
    return '';
  }
  root.LobbyPassword = { derive, weakness };
})(globalThis);
