/** Puts the site in dist/: the pages here, plus each app with lobby.js in charge of starting its scripts. */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { basename, dirname, join, relative, sep } from 'node:path';
import { buildSync } from 'esbuild';
import { ads, SCRIPTS } from '../src/ads.js';
import { APPS, KEYS } from '../src/apps.js';
import { FINGER } from '../src/windows.js';

if (process.platform === 'win32') { console.error(FINGER); process.exit(1); } // Linux and Macs only

const root = fileURLToPath(new URL('..', import.meta.url)), dist = join(root, 'dist'), MOST = 900_000;
const replaceOnce = (text, from, to, what) => {
  if (text.split(from).length !== 2) throw new Error(`${what}: expected exactly one ${from}`);
  return text.replace(from, () => to);
};
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
cpSync(join(root, 'pages'), dist, { recursive: true });
// Three.js, for Watashiwa's 3D world, as one plain script that sets window.THREE: pages load only plain scripts, from this site.
buildSync({ stdin: { contents: "export * from 'three';", resolveDir: root }, bundle: true, format: 'iife', globalName: 'THREE',
  minify: true, legalComments: 'eof', outfile: join(dist, 'vendor/three.js'), logLevel: 'warning' });
const items = APPS.filter(a => !a.hidden).map(a => `    <li><a href="/${a.id}/"><svg class="icon" viewBox="0 0 32 32" aria-hidden="true">${a.icon}</svg><div>${a.name}<span>${a.summary}</span></div></a></li>`).join('\n');
const home = join(dist, 'index.html');
writeFileSync(home, replaceOnce(readFileSync(home, 'utf8'), '<!--APPS-->', items, 'index.html'));

// The ads shown before an app opens, served from /friends/, since ad blockers stop anything from /ads/: the player, the animated ones, and the videos.
const adsFrom = join(root, '../ads');
cpSync(adsFrom, join(dist, 'friends'), { recursive: true, filter: p => !/^\.|\.md$|\.py$|^voices\.json$|^__pycache__$/.test(basename(p)) });
const ADS = ads(existsSync(join(adsFrom, 'videos')) ? readdirSync(join(adsFrom, 'videos')).map(name => ({ name, size: statSync(join(adsFrom, 'videos', name)).size })) : []);

// The Drinks page shows ads too, for carrots.
const PLAYER = `<script src="/friends/player.js" data-list="${ADS.join(' ')}" data-scripts="${SCRIPTS.join(' ')}"></script>`, drinks = join(dist, 'drinks/index.html');
writeFileSync(drinks, replaceOnce(readFileSync(drinks, 'utf8'), '<!--ADS-->', PLAYER, 'drinks'));

for (const app of APPS) {
  const out = join(dist, app.id);
  // Only what the page loads: no tests, servers or READMEs.
  cpSync(join(root, app.source), out, { recursive: true, filter: p => !/^\.|\.test\.js$|\.md$|\.py$|^__pycache__$/.test(basename(p)) });
  const file = join(out, 'index.html');
  const scripts = [];
  let html = readFileSync(file, 'utf8').replace(/<script src="([^"]+)"><\/script>\n?/g, (_, src) => { scripts.push(src); return ''; });
  if (!scripts.length || /<script/i.test(html)) throw new Error(`${app.id}: its scripts could not be read`);
  html = replaceOnce(html, '</head>', '<link rel="stylesheet" href="/lobby.css">\n<link rel="stylesheet" href="/friends/style.css">\n</head>', app.id);
  html = replaceOnce(html, '</body>', `<script src="/merge.js"></script>\n${PLAYER}\n<script src="/lobby.js" data-keys="${app.keys.join(' ')}" data-all="${KEYS.join(' ')}" data-larp="${app.score ? app.id : ''}" data-scripts="${scripts.join(' ')}"></script>\n</body>`, app.id);
  writeFileSync(file, html);
}
// The site's icon, in the tab and on a phone's home screen. The apps' own pages have none.
const NO_ICON = '<link rel="icon" href="data:,">', ICON = '<link rel="icon" type="image/png" href="/icon.png">\n<link rel="apple-touch-icon" href="/icon-large.png">\n<link rel="manifest" href="/manifest.webmanifest">';
// Scripts, styles and icons get ?v=<hash of the file>, so browsers can keep them until they change (see worker.js).
const stamp = (folder, ref) => {
  const file = ref.startsWith('/') ? join(dist, ref) : join(folder, ref);
  return `${ref}?v=${createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12)}`;
};
for (const name of readdirSync(dist, { recursive: true }).filter(n => n.endsWith('.html'))) {
  const file = join(dist, name), folder = dirname(file);
  const html = readFileSync(file, 'utf8'), kept = name.startsWith('login') ? html : replaceOnce(html, '</body>', '<script src="/offline.js"></script>\n</body>', name);
  writeFileSync(file, replaceOnce(kept, NO_ICON, ICON, name)
    .replace(/\b(src|href)="([^":?]+\.(?:js|css|png))"/g, (_, attribute, ref) => `${attribute}="${stamp(folder, ref)}"`)
    .replace(/data-scripts="([^"]*)"/g, (_, list) => `data-scripts="${list.split(' ').filter(Boolean).map(ref => stamp(folder, ref)).join(' ')}"`));
}
// What the browser keeps to open the site without a connection (offline/sw.js): all of it but /more/, which can be taken away, and the videos.
// The ads' voices are more than half of everything, so each is kept once it has been heard (LATER), and no phone fetches them all.
const files = {}, later = {}; let first = 0;
for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || entry.name.startsWith('.')) continue;
  const file = join(entry.parentPath, entry.name), path = `/${relative(dist, file).split(sep).join('/')}`;
  if (/^\/(more|friends\/videos)\//.test(path)) continue;
  const data = readFileSync(file), hash = createHash('sha256').update(data).digest('hex').slice(0, 12);
  if (path.startsWith('/friends/voices/')) { later[path] = hash; continue; }
  files[path.replace(/(^|\/)index\.html$/, '$1')] = hash; first += /\.(png|jpg|m4a|mp4)$/.test(path) ? data.length : gzipSync(data).length;
}
writeFileSync(join(dist, 'sw.js'), `const FILES = ${JSON.stringify(files)}, LATER = ${JSON.stringify(later)};\n${['outbox.js', 'sw.js'].map(f => readFileSync(join(root, 'offline', f), 'utf8')).join('\n')}`);
// Everyone's phone fetches this much once, and after that only what has changed.
if (first > MOST) throw new Error(`A first visit would take ${Math.round(first / 1000)} kB, more than ${MOST / 1000}. Make something smaller, or keep it only once it is used (LATER).`);
console.log(`Built ${APPS.length} apps in dist/. A first visit takes ${Math.round(first / 1000)} kB.`);
