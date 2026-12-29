/* The cookie pop-up on the home page. The site has one cookie, the one that keeps you signed in, so there is nothing to
   choose: both buttons only close it. This device remembers that it was closed, not which button did it. */
(function () {
  'use strict';
  const KEY = 'lobby.cookies';
  if (localStorage.getItem(KEY)) return;
  const box = document.createElement('section'), text = document.createElement('p'), buttons = document.createElement('div');
  box.id = 'cookies'; box.setAttribute('aria-label', 'Cookies');
  text.textContent = 'We value your privacy, and we have a cookie. It keeps you signed in. Accept or reject it, as you like: nothing will change.';
  for (const choice of ['Accept cookies', 'Reject cookies']) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = choice;
    b.addEventListener('click', () => { localStorage.setItem(KEY, 'closed'); box.remove(); });
    buttons.append(b);
  }
  box.append(text, buttons); document.body.append(box);
})();
