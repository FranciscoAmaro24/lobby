/** What a request may change by itself, and what waits for an owner. No files and no network here, so web/tests/requests.test.mjs tests it. */
const MOST_FILES = 80, LARGEST = 3_000_000;

/** Parts of web/ that are only looks or play. Everything else there (sign-in, the router, the database, the build) needs an OK. */
const WEB = [/^web\/pages\/(?!login\/|requests\/|more\/|lobby\.js$|home\.js$|password\.js$|offline\.js$|merge\.js$)/, /^web\/src\/apps\.js$/, /^web\/tests\/(?!requests\.test|local\.mjs$|dev-server\.mjs$)/, /^web\/README\.md$/];
/** Run on somebody's own computer, or read by Claude or a tool as instructions. */
const CAREFUL = /(^|\/)(\.[^/]+|CLAUDE[^/]*\.md|AGENTS\.md|package(-lock)?\.json|Package\.swift)(\/|$)|\.(py|sh|command|swift|plist|toml|ya?ml)$/i;
/** Ways for a page or the worker to reach what the folders above are meant to keep apart. */
const REACH = [[/cloudflare:/, 'the worker\'s own keys'], [/api\/(builder|requests|people|links|password|username|session|join|reset)\b/, 'accounts or requests'], [/serviceWorker/, 'what browsers keep of the site']];

export function free(path) {
  if (path === '.gitignore' || path === 'README.md') return true;
  if (CAREFUL.test(path)) return false;
  if (path.startsWith('web/')) return WEB.some(r => r.test(path));
  return path.includes('/') && !/^(lobby|docs)\//.test(path);
}
/** files: [{ path, mode, size }], with mode '000000' for one that is gone; added: the lines that are new. Gives { refuse } or { ask: [reasons] }. */
export function judge(files, added) {
  if (!files.length) return { refuse: 'Nothing was changed.' };
  if (files.length > MOST_FILES) return { refuse: `It changed ${files.length} files, more than the ${MOST_FILES} allowed at once.` };
  const odd = files.find(f => !['100644', '100755', '000000'].includes(f.mode)); if (odd) return { refuse: `${odd.path} is a link, not a file.` };
  const big = files.find(f => f.size > LARGEST); if (big) return { refuse: `${big.path} is too large.` };
  // GitHub does not let a job change these either.
  const own = files.find(f => f.path.startsWith('.github/')); if (own) return { refuse: `It would change ${own.path}, which is how the site is tested and put online. That has to be done by hand.` };
  const ask = files.filter(f => !free(f.path)).map(f => f.path);
  return { ask: [...ask, ...REACH.filter(([r]) => added.some(l => r.test(l))).map(([, what]) => `code that reaches ${what}`)] };
}
