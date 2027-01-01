/* Dividing by 170: reading what was typed, and writing the answer. No DOM. Runs in the browser (window.Divide) and in Node (require). */
(function (root) {
  'use strict';
  const BY = 170;

  /** The number in the text, or null if it is not one. "1,250" is 1250; a comma that cannot separate thousands is a decimal one ("2,5"). */
  function read(text) {
    let s = String(text).replace(/\s/g, '').replace(/[−–]/g, '-');
    if (/^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, '');
    else if (!s.includes('.')) s = s.replace(',', '.');
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n || 0 : null; // || 0, so that -0 is 0
  }
  const divide = n => n / BY;
  /** With thousands separators, rounded to this many significant digits. */
  const write = (n, digits = 12) => n.toLocaleString('en-US', { maximumSignificantDigits: digits }).replace('-', '−');

  const api = { BY, read, divide, write };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Divide = api;
})(typeof window !== 'undefined' ? window : globalThis);
