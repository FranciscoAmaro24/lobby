/** Everybody's carrots: one purse for each person, for races alone, races together, drinks and ads. They are kept by the
 *  racecourse (track.js), which does one thing at a time, so the same carrots cannot be spent twice. No storage here. */
import Season from '../../dead-cert/season.js';
import { nightOf } from './drinks.js';
import { Problem } from './http.js';

/** What an ad pays, how many pay in a day (noon to noon in Japan, as for drinks), and the least time one takes. */
export const AD = 100, ADS = 5, WATCH = 15_000;
const MOST = 1e12, REMEMBER = 60, MAX_CHANGES = 50;
const whole = (n, least, most) => Number.isSafeInteger(n) && n >= least && n <= most;
const amount = n => (whole(n, 0, MOST) ? n : 0);
const count = n => `${n.toLocaleString('en-GB')} ${n === 1 ? 'carrot' : 'carrots'}`;

/** Someone's purse, made if they have none. There used to be two, one for races alone (solo) and one for races together:
 *  the first time, the larger of the two becomes the only one. */
export function seat(purses, { id, name, solo }) {
  const purse = purses[id] ||= { carrots: Season.START, best: Season.START, begged: 0 };
  purse.name = name;
  if (!purse.joined) {
    purse.carrots = Math.max(purse.carrots, amount(solo?.carrots));
    purse.best = Math.max(purse.best, amount(solo?.best), purse.carrots);
    purse.begged += amount(solo?.begged);
    purse.joined = true;
  }
  return purse;
}
/** Harry has 4,000 carrots, given once (track.js keeps to whom), and no end of cucumbers, which do nothing. True if it was now. */
export const CUCUMBERS = '∞';
export function harry(table) {
  const [id, purse] = Object.entries(table.purses).find(([, p]) => p.joined && p.name?.toLowerCase() === 'harry') || [];
  if (table.harry || !purse) return false;
  table.harry = id; purse.carrots = 4000; purse.best = Math.max(purse.best, 4000); purse.cucumbers = CUCUMBERS;
  return true;
}
export function add(purse, by) {
  purse.carrots = Math.max(0, Math.min(MOST, purse.carrots + by));
  purse.best = Math.max(purse.best, purse.carrots);
}
/** True the first time an id is seen. A change may be sent again when its answer was lost, or by a second device. */
function once(purse, id) {
  if (purse.done?.includes(id)) return false;
  purse.done = [...(purse.done || []), id].slice(-REMEMBER);
  return true;
}
function take(purse, held, carrots) {
  const free = purse.carrots - held;
  if (carrots > free) throw new Problem(400, `that costs ${count(carrots)}, and you have ${count(free)}${held ? ' that are not on a horse' : ''}`);
  purse.carrots -= carrots;
}
const adsLeft = (purse, now) => ADS - (purse.ads?.day === nightOf(now) ? purse.ads.seen : 0);

/** What can be done to a purse. held is what is on a slip for the next race together. */
const ACTS = {
  look() {},
  /** Races run on someone's own device, and carrots found behind the stables there. */
  change(purse, { changes }) {
    if (!Array.isArray(changes) || changes.length > MAX_CHANGES || !changes.every(c => whole(c?.by, -MOST, MOST) && typeof c.id === 'string' && c.id && c.id.length <= 80)) throw new Problem(400, 'bad request');
    const fresh = changes.filter(c => once(purse, c.id));
    add(purse, fresh.reduce((sum, c) => sum + c.by, 0));
    purse.begged += fresh.filter(c => c.beg === true).length;
  },
  spend(purse, { carrots }, { held }) { take(purse, held, carrots); },
  pay(purse, { id, carrots }) { if (once(purse, id)) add(purse, carrots); },
  give(purse, { carrots }, { held, to }) {
    if (!whole(carrots, 1, MOST)) throw new Problem(400, 'send at least one carrot');
    take(purse, held, carrots); add(to, carrots);
  },
  /** An ad begins: it pays only if it is claimed later, by its token. */
  ad(purse, _, { now }) {
    if (adsLeft(purse, now) < 1) throw new Problem(400, 'those were all the ads for today');
    purse.ad = { token: crypto.randomUUID(), at: now };
    return { token: purse.ad.token, wait: WATCH };
  },
  claim(purse, { token }, { now }) {
    if (!purse.ad || purse.ad.token !== token) throw new Problem(400, 'that ad was already paid for');
    if (now - purse.ad.at < WATCH) throw new Problem(400, 'that was too quick to have been an ad');
    if (adsLeft(purse, now) < 1) throw new Problem(400, 'those were all the ads for today');
    purse.ad = null; purse.ads = { day: nightOf(now), seen: ADS - adsLeft(purse, now) + 1 };
    add(purse, AD);
  },
};
/** Does it, or throws a Problem and changes nothing that matters. Gives back what the page is told. */
export function act(purse, { act: name, ...what }, { held, now, to }) {
  if (!Object.hasOwn(ACTS, name)) throw new Problem(400, 'bad request');
  const more = ACTS[name](purse, what, { held, now, to });
  return { carrots: purse.carrots, best: purse.best, begged: purse.begged, ads: { left: adsLeft(purse, now), each: AD }, ...(purse.cucumbers ? { cucumbers: purse.cucumbers } : {}), ...more };
}
