/* The page: the answer follows what is typed. All text goes in through textContent, never innerHTML. */
(function () {
  'use strict';
  const D = window.Divide, $ = id => document.getElementById(id);
  const number = $('number');

  function show() {
    const n = D.read(number.value), wrong = n === null && number.value.trim() !== '';
    // The sum repeats the number as it was understood, since "1,250" could be read in two ways.
    $('sum').textContent = n === null ? '' : `${D.write(n, 15)} ÷ ${D.BY} =`;
    $('answer').textContent = n === null ? '' : D.write(D.divide(n));
    $('error').textContent = wrong ? 'Type a number, such as 850 or 42.5.' : '';
    number.setAttribute('aria-invalid', String(wrong));
  }

  number.addEventListener('input', show);
  show(); // a browser may keep what was typed when the page is reloaded
  number.focus();
})();
