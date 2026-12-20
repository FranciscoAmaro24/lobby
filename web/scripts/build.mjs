/** Puts the site in dist/: the pages here, plus each app with lobby.js in charge of starting its scripts. */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { basename, join } from 'node:path';
import { APPS, KEYS } from '../src/apps.js';

const root = fileURLToPath(new URL('..', import.meta.url)), dist = join(root, 'dist');
const replaceOnce = (text, from, to, what) => {
  if (text.split(from).length !== 2) throw new Error(`${what}: expected exactly one ${from}`);
  return text.replace(from, () => to);
};
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
cpSync(join(root, 'pages'), dist, { recursive: true });
const items = APPS.map(a => `    <li><a href="/${a.id}/"><svg class="icon" viewBox="0 0 32 32" aria-hidden="true">${a.icon}</svg><div>${a.name}<span>${a.summary}</span></div></a></li>`).join('\n');
const home = join(dist, 'index.html');
writeFileSync(home, replaceOnce(readFileSync(home, 'utf8'), '<!--APPS-->', items, 'index.html'));

for (const app of APPS) {
  const out = join(dist, app.id);
  // Only what the page loads: no tests, servers or READMEs.
  cpSync(join(root, app.source), out, { recursive: true, filter: p => !/^\.|\.test\.js$|\.md$|\.py$|^__pycache__$/.test(basename(p)) });
  const file = join(out, 'index.html');
  const scripts = [];
  let html = readFileSync(file, 'utf8').replace(/<script src="([^"]+)"><\/script>\n?/g, (_, src) => { scripts.push(src); return ''; });
  if (!scripts.length || /<script/i.test(html)) throw new Error(`${app.id}: its scripts could not be read`);
  html = replaceOnce(html, '</head>', '<link rel="stylesheet" href="/lobby.css">\n</head>', app.id);
  html = replaceOnce(html, '</body>', `<script src="/merge.js"></script>\n<script src="/lobby.js" data-keys="${app.keys.join(' ')}" data-all="${KEYS.join(' ')}" data-larp="${app.score ? app.id : ''}" data-scripts="${scripts.join(' ')}"></script>\n</body>`, app.id);
  writeFileSync(file, html);
}
console.log(`Built ${APPS.length} apps in dist/`);
