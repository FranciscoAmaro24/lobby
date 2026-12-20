/** Makes a link straight in the live database, for the first account or if an owner is locked out. An owner invite works once.
 *  node scripts/link.mjs invite [--owner]      node scripts/link.mjs reset <username>      (needs: npx wrangler login) */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { digest, INVITE_USES, LINK_DAYS } from '../src/auth.js';

const [kind, arg] = process.argv.slice(2), name = (arg || '').toLowerCase();
if (!Object.hasOwn(LINK_DAYS, kind) || (kind === 'reset' ? !/^[a-z0-9][a-z0-9_-]{1,29}$/.test(name) : arg && arg !== '--owner')) {
  console.error('Usage: node scripts/link.mjs invite [--owner] | reset <username>');
  process.exit(1);
}
const uses = kind === 'invite' && !arg ? INVITE_USES : 1;
const code = randomBytes(32).toString('hex'), hash = await digest(code), expires = Date.now() + LINK_DAYS[kind] * 86_400_000;
// Every value here is made above or checked by a pattern, so none can change the statement.
const sql = kind === 'invite' ? `INSERT INTO links (hash, kind, owner, uses_left, expires) VALUES ('${hash}', 'invite', ${arg ? 1 : 0}, ${uses}, ${expires}) RETURNING kind`
  : `INSERT INTO links (hash, kind, user_id, uses_left, expires) SELECT '${hash}', 'reset', id, ${uses}, ${expires} FROM users WHERE username = '${name}' RETURNING kind`;
const out = execFileSync('npx', ['-y', 'wrangler', 'd1', 'execute', 'kiko-lobby', '--remote', '--json', '--command', sql],
  { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
if (!out.includes(`"${kind}"`)) { console.error(`No link was made. ${kind === 'reset' ? `Is there a user called ${name}?` : out}`); process.exit(1); }
console.log(`https://kiko-lobby.dev/login/#${kind}=${code}\nWorks ${uses === 1 ? 'once' : `for up to ${uses} people`}, for ${LINK_DAYS[kind]} day(s).`);
