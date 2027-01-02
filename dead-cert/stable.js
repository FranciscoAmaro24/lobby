/* Career: a stable of horse cards, the packs they come in, and a league of rival stables. Three of yours race three of theirs
   on the normal course. Kept in the account as dead-cert.career.v1. What a pack holds follows from the save's seed and the
   pack's id and kind, so the same pack opened on two devices gives the same horses. No DOM. */
(root => {
  'use strict';
  const inNode = typeof module !== 'undefined' && module.exports;
  const { random, mix, pick, family, isSam, NAMES, QUIRKS, QUIRK, CLOTHS, COATS, RUNNERS } = inNode ? require('./horses.js') : root.Horses;
  const { run, CHEERS } = inNode ? require('./race.js') : root.Race;
  const Prizes = inNode ? require('./prizes.js') : root.Prizes;

  const whole = (n, least = 0, most = 1e12) => Number.isInteger(n) && n >= least && n <= most;
  const object = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const hash = text => mix(...Array.from(String(text), c => c.codePointAt(0)));

  // ---------- strength ----------
  /** How much each stat counts in the rating. Not a matter of taste: it is what each does in a race, measured by running many. */
  const WEIGHTS = { speed: 0.81, footing: 0.15, heart: 0.04 };
  /** What one rating point is worth, in metres a second. */
  const POINT = 0.048;
  const toSpeed = s => 3 + (s - 40) * WEIGHTS.speed * POINT / 0.33, toFooting = s => 0.2 + s * 0.066, toHeart = s => 0.6 + s * 0.014;
  /** What a quirk is really worth in metres a second, measured against a normal horse with the same stats, at each of these
   *  footings. Being unable to fall is worth a lot to a clumsy horse, and next to nothing to one that never falls. */
  const AT = [0.5, 3, 5, 6.7];
  const EDGE = {
    ghost: [0.06, -0.29, -0.48, -0.61], skates: [-0.12, 0.12, 0.27, 0.4], rocket: [0.04, 0.04, 0.04, 0.04], beans: [-0.07, -0.07, -0.07, -0.07],
    coat: [0.23, 0.19, 0.19, 0.19], dreamer: [0.17, 0.17, 0.17, 0.16], mummy: [0.03, 0.03, 0.03, 0.03], old: [0.04, -0.18, -0.33, -0.41],
    guys: [0.14, 0.13, 0.11, 0.09], blind: [0.06, 0.23, 0.35, 0.43], unicorn: [0.03, 0.03, 0.03, 0.03], revenge: [0.45, 0.45, 0.45, 0.45],
  };
  function edge(quirk, footing) {
    const e = EDGE[quirk]; if (!e) return 0;
    const f = clamp(toFooting(footing), AT[0], AT[3]), k = f < AT[1] ? 0 : f < AT[2] ? 1 : 2;
    return (e[k] + (e[k + 1] - e[k]) * (f - AT[k]) / (AT[k + 1] - AT[k])) / POINT;
  }
  /** How good a horse is, 1 to 99, its quirk included. Equal ratings win about equally often. */
  const rating = card => clamp(Math.round(card.speed * WEIGHTS.speed + card.footing * WEIGHTS.footing + card.heart * WEIGHTS.heart + edge(card.quirk, card.footing)), 1, 99);

  // ---------- cards ----------
  const RANGE = { common: [28, 48], uncommon: [42, 60], rare: [55, 72], epic: [68, 84], legendary: [86, 97] }, WORTH = { common: 15, uncommon: 40, rare: 120, epic: 320, legendary: 900 };
  const RARITIES = Prizes.RARITIES.map(r => Object.freeze({ ...r, least: RANGE[r.id][0], most: RANGE[r.id][1] })), RARITY = new Map(RARITIES.map(r => [r.id, r]));
  const STUDS = [
    ['gravy', 'Gravy Lane', 'Third generation. Nobody remembers of what.'],
    ['soggy', 'Soggy Bottom', 'Below sea level, and proud of it.'],
    ['manor', 'Slightly Lesser Manor', 'Old money. Very old. Some of it is shells.'],
    ['doom', 'Doomdipper Racing', 'Trained entirely on fairground rides.'],
    ['accounts', 'The Accounts Department', 'These horses are deductible.'],
    ['orchard', 'Stolen Orchard', 'Please do not ask about the apples.'],
  ].map(([id, name, text]) => Object.freeze({ id, name, text }));
  const LOAN = Object.freeze({ id: 'loan', name: 'On loan', text: 'Back by six, with a full tank.' });
  /** Every stud by id, and the place loan horses come from. */
  const STUD = new Map([...STUDS, LOAN].map(s => [s.id, s]));

  const L = (name, sex, quirk, stud, coat, speed, footing, heart, text) => [name, Object.freeze({ name, sex, quirk, stud, coat, speed, footing, heart, text })];
  /** The legendary horses: one-offs, always the same, by name. */
  const LEGENDS = new Map([
    L('The Horse', 'm', 'plain', 'manor', ['#8a4b1f', '#1a100a'], 98, 96, 88, 'The original. All other horses are based on this one.'),
    L('The Late Gerald', 'm', 'ghost', 'manor', ['#dfe9f5', '#b8c8de'], 99, 5, 99, 'Won everything in 1911. Nobody has had the heart to tell him.'),
    L('Unlicensed Comet', 'f', 'rocket', 'doom', ['#2a2f5a', '#f0a030'], 95, 84, 90, 'Visible from most of Europe. Insured in none of it.'),
    L('Duchess of Wheels', 'f', 'skates', 'doom', ['#f3d9e4', '#b0436f'], 88, 80, 72, 'Has never once stopped on purpose.'),
    L('Baron von Beans', 'm', 'beans', 'gravy', ['#6b7a3a', '#e0cf8a'], 94, 82, 80, 'You hear him, then you see him, then you open a window.'),
    L('Definitely One Horse', 'm', 'coat', 'accounts', ['#c79a5b', '#4a2c18'], 84, 86, 93, 'Signs everything twice, in different handwriting.'),
    L('Lady Flutterby', 'f', 'dreamer', 'orchard', ['#f4efe2', '#d9a35c'], 90, 78, 65, 'Would be unbeaten if there were no butterflies.'),
    L('Mum\'s Actual Favourite', 'f', 'mummy', 'gravy', ['#d08a4a', '#fff3d6'], 91, 88, 99, 'The other foals suspected. There is now a certificate.'),
    L('Pelican Crossing', 'm', 'zebra', 'accounts', ['#f2f0ea', '#1c1c1c'], 92, 90, 75, 'Traffic stops for him. It is the law.'),
    L('Great-Gran Prix', 'f', 'old', 'soggy', ['#b9bcc4', '#f2f2f2'], 99, 88, 97, 'Aged 31 since 1974.'),
    L('Justice', 'f', 'blind', 'manor', ['#3b2a23', '#d4af37'], 85, 86, 78, 'Blind, slow to arrive, and then all at once.'),
    L('The Last Unicorn But One', 'f', 'unicorn', 'orchard', ['#ffffff', '#c9a0dc'], 93, 91, 85, 'The last one still owes her money.'),
  ]);
  const ALL_COATS = [...COATS, ...[...LEGENDS.values()].map(l => l.coat)];

  /** A horse of a wanted rating: the quirk, footing and heart are drawn, and the speed follows from them. */
  function make(rng, want, rarity, names, stud = pick(rng, STUDS).id) {
    const quirk = pick(rng, QUIRKS.flatMap(q => Array(q.weight || 1).fill(q))).id, near = spread => clamp(Math.round(want + (rng() * 2 - 1) * spread), 1, 99);
    const card = { name: pick(rng, names), sex: rng() < 0.5 ? 'm' : 'f', quirk, rarity, coat: [...pick(rng, COATS)], stud, speed: 1, footing: near(20), heart: near(30) };
    card.speed = clamp(Math.round((want - card.footing * WEIGHTS.footing - card.heart * WEIGHTS.heart - edge(quirk, card.footing)) / WEIGHTS.speed), 1, 99);
    return card;
  }
  /** Usually near the middle of its rarity, seldom at either end. */
  function draw(rng, rarity, names) {
    if (rarity === 'legendary') {
      const { text, coat, ...rest } = pick(rng, [...LEGENDS.values()]);
      return { ...rest, coat: [...coat], rarity };
    }
    const { least, most } = RARITY.get(rarity);
    return make(rng, least + (rng() + rng()) / 2 * (most - least), rarity, names);
  }

  const sellPrice = card => {
    const r = RARITY.get(card.rarity);
    return Math.round(WORTH[r.id] * (0.8 + 0.4 * clamp((rating(card) - r.least) / (r.most - r.least), 0, 1)));
  };
  /** Horses of one stud know each other's smell. bonus is in rating points, for all three. */
  function chemistry(cards) {
    const count = new Map(); for (const c of cards) if (c && c.stud !== LOAN.id) count.set(c.stud, (count.get(c.stud) || 0) + 1);
    const [stud, n] = [...count].sort((a, b) => b[1] - a[1])[0] || [null, 0], name = STUD.get(stud)?.name;
    return n >= 3 ? { bonus: 5, text: `All from ${name}. They share a brain, and today they brought it.` }
      : n === 2 ? { bonus: 2, text: `Two from ${name}. They nod at each other.` } : { bonus: 0, text: 'Three strangers in a field.' };
  }

  // ---------- packs ----------
  const RANK = new Map(RARITIES.map(r => [r.id, r.rank]));
  /** What is shown must be true, so the odds of a pack with a floor include what the floor does: when no card reaches it, the last
   *  one is drawn again from the floor up. Each is the share of all cards in such packs, over many. */
  function shown(odds, size, floor) {
    if (!floor) return odds;
    const low = RARITIES.filter(r => r.rank < RANK.get(floor)).reduce((sum, r) => sum + odds[r.id], 0), again = low ** size / size;
    return Object.fromEntries(RARITIES.map(({ id, rank }) => [id, odds[id] + (rank < RANK.get(floor) ? (low ? -again * odds[id] / low : 0) : again * odds[id] / (1 - low))]));
  }
  const DRAWN = new Map(), PACKS = new Map();
  for (const [id, name, price, size, drawn, floor, text] of [
    ['paper', 'Paper bag', 250, 3, [0.66, 0.26, 0.07, 0.009, 0.001], null, 'Three horses, folded.'],
    ['nosebag', 'Nosebag', 700, 4, [0.38, 0.37, 0.2, 0.045, 0.005], 'uncommon', 'Four horses and some oats. At least one is uncommon or better.'],
    ['horsebox', 'Horsebox', 2000, 5, [0.15, 0.36, 0.35, 0.12, 0.02], 'rare', 'Five horses, and none of them reversed it in. At least one is rare or better.'],
    ['velvet', 'Velvet box', null, 3, [0, 0.25, 0.45, 0.24, 0.06], 'epic', 'Not for sale. At least one is epic or better, and knows it.'],
    ['starter', 'Starter pack', null, 4, [0.75, 0.25, 0, 0, 0], null, 'Three common horses, and an uncommon one to look up to.'],
  ]) {
    const odds = Object.fromEntries(RARITIES.map((r, i) => [r.id, drawn[i]])); DRAWN.set(id, odds);
    PACKS.set(id, Object.freeze({ id, name, text, price, size, odds: Object.freeze(shown(odds, size, floor)), ...(floor && { floor }) }));
  }

  function roll(rng, odds, least = 0) {
    const from = RARITIES.filter(r => r.rank >= least && odds[r.id] > 0); let at = rng() * from.reduce((sum, r) => sum + odds[r.id], 0);
    return (from.find(r => (at -= odds[r.id]) < 0) || from.at(-1)).id;
  }
  /** The horses in a pack, the best last. */
  function contents(seed, id, kind) {
    const rng = random(mix(seed, hash(id), hash(kind))), { size, floor } = PACKS.get(kind), odds = DRAWN.get(kind), taken = new Set();
    const free = () => NAMES.filter(n => !taken.has(n) && !isSam(n)), keep = card => { taken.add(card.name); return card; };
    // The first race must be a fair one, so the starter pack is dealt and not drawn.
    if (kind === 'starter') return [34, 38, 42, 48].map((want, k) => keep(make(rng, want + rng() * 4 - 2, k < 3 ? 'common' : 'uncommon', free())));
    const kinds = Array.from({ length: size }, () => roll(rng, odds));
    if (floor && !kinds.some(r => RANK.get(r) >= RANK.get(floor))) kinds[size - 1] = roll(rng, odds, RANK.get(floor));
    return kinds.map(r => keep(draw(rng, r, free()))).sort((a, b) => RANK.get(a.rarity) - RANK.get(b.rarity) || rating(a) - rating(b));
  }

  // ---------- the save ----------
  const START = 'starter', SQUAD = 3, SEASON = 6, LOWEST = 8, AWAY = 2, UP = 10, DOWN = 4;
  const LOANS = new Map([['Borrowed Barry', 'm', 'Must be returned with the same number of legs.'], ['Deposit Required', 'f', 'Scratches were already there.'], ['Rental Horse', 'm', 'You will be charged for the hay.']]
    .map(([name, sex, text], k) => [`loan-${k}`, Object.freeze({ name, sex, quirk: 'plain', rarity: 'common', coat: COATS[4], stud: LOAN.id, speed: 24, footing: 30, heart: 30, text })]));
  // A letter or digit first, which also keeps __proto__ out. Loan ids are not anybody's to have.
  const goodId = id => typeof id === 'string' && /^[a-z0-9][\w.:-]{0,79}$/i.test(id) && !id.startsWith('loan-');
  const blankLeague = () => ({ division: LOWEST, season: 1, played: 0, points: 0, won: 0, drawn: 0, lost: 0, titles: 0, races: 0, squad: [], hurt: {}, pending: null });
  const blank = seed => ({ seed: seed >>> 0, packs: { [START]: START }, cards: {}, league: blankLeague(), updated: 0 });

  const STATS = ['speed', 'footing', 'heart'];
  function goodCard(c) {
    if (!object(c) || typeof c.name !== 'string' || !c.name.trim() || c.name.length > 60 || !['m', 'f'].includes(c.sex) || typeof c.quirk !== 'string' || !QUIRK.has(c.quirk)) return null;
    if (!RARITY.has(c.rarity) || !STUDS.some(s => s.id === c.stud) || !STATS.every(k => whole(c[k], 1, 99))) return null;
    const coat = Array.isArray(c.coat) && ALL_COATS.find(x => x[0] === c.coat[0] && x[1] === c.coat[1]); if (!coat) return null;
    return { name: c.name, sex: c.sex, quirk: c.quirk, rarity: c.rarity, coat: [...coat], stud: c.stud, speed: c.speed, footing: c.footing, heart: c.heart };
  }
  /** Reads a saved copy. Anything odd in it is dropped. seed: for a save that has none. */
  function load(text, seed) {
    let d; try { d = JSON.parse(text); } catch { return blank(seed); }
    if (!object(d)) return blank(seed);
    const s = blank(whole(d.seed, 0, 4294967295) ? d.seed : seed);
    if (whole(d.updated, 0, 1e15)) s.updated = d.updated;
    if (object(d.packs)) for (const [id, kind] of Object.entries(d.packs)) if (goodId(id) && (kind === 0 || (typeof kind === 'string' && PACKS.has(kind)))) s.packs[id] = kind;
    if (object(d.cards)) for (const [id, c] of Object.entries(d.cards)) { const card = c === 0 ? 0 : goodCard(c); if (goodId(id) && card !== null) s.cards[id] = card; }
    if (!object(d.league)) return s;
    const { league } = s, from = d.league;
    if (whole(from.division, 1, LOWEST)) league.division = from.division;
    for (const k of ['season', 'titles', 'races']) if (whole(from[k], k === 'season' ? 1 : 0)) league[k] = from[k];
    const { won, drawn, lost } = from;
    if ([won, drawn, lost].every(n => whole(n, 0, SEASON - 1)) && won + drawn + lost < SEASON) Object.assign(league, { won, drawn, lost, played: won + drawn + lost, points: won * 3 + drawn });
    const three = v => (Array.isArray(v) ? [...new Set(v.filter(id => horse(s, id)))].slice(0, SQUAD) : []);
    league.squad = three(from.squad);
    if (object(from.hurt)) for (const [id, n] of Object.entries(from.hurt)) if (mine(s, id) && whole(n, 1, AWAY)) league.hurt[id] = n;
    const p = from.pending;
    if (object(p) && p.seed === raceSeed(s) && Array.isArray(p.squad) && p.squad.length === SQUAD && three(p.squad).length === SQUAD) {
      const cheers = (Array.isArray(p.cheers) ? p.cheers : []).filter(goodCheer).slice(0, CHEERS).map(({ step, i }) => ({ step, i }));
      league.pending = { squad: three(p.squad), cheers, seed: p.seed };
    }
    return s;
  }
  const goodCheer = c => object(c) && whole(c.step, 0, 1e5) && whole(c.i, 0, RUNNERS - 1);

  const mine = (save, id) => (typeof id === 'string' && has(save.cards, id) && save.cards[id]) || null;
  /** A card by its id, yours or on loan, or null. */
  const horse = (save, id) => mine(save, id) || LOANS.get(id) || null;
  /** With its id, and for a legend its own text, which is not worth saving with every card. */
  const told = (id, card) => ({ id, ...card, ...(card.rarity === 'legendary' && LEGENDS.has(card.name) && { text: LEGENDS.get(card.name).text }) });
  const owned = save => Object.entries(save.cards).filter(([, c]) => c).map(([id, c]) => told(id, c)).sort((a, b) => rating(b) - rating(a) || RANK.get(b.rarity) - RANK.get(a.rarity) || (a.id < b.id ? -1 : 1));
  const unopened = save => Object.entries(save.packs).filter(([, kind]) => kind).map(([id, kind]) => ({ id, kind }));
  /** Puts a pack in the save. The same id a second time does nothing, opened or not. */
  function grant(save, id, kind) {
    if (!goodId(id) || !PACKS.has(kind) || has(save.packs, id)) return false;
    save.packs[id] = kind; return true;
  }
  /** Gives the new horses, worst first, or [] when there is no such pack to open. */
  function open(save, id) {
    const kind = goodId(id) && has(save.packs, id) ? save.packs[id] : 0; if (!kind) return [];
    const got = contents(save.seed, id, kind).map((card, k) => [`${id}.${k}`, card]).filter(([at]) => !has(save.cards, at));
    save.packs[id] = 0;
    for (const [at, card] of got) save.cards[at] = card;
    save.league.squad = ready(save, ownPlaces(save));
    return got.map(([at, card]) => told(at, card));
  }
  /** Gives what it brought in, or 0 when it cannot be sold. */
  function sell(save, id) {
    const card = mine(save, id), { league } = save; if (!card || league.pending?.squad.includes(id)) return 0;
    save.cards[id] = 0; delete league.hurt[id];
    if (league.squad.includes(id)) league.squad = ready(save, league.squad);
    return sellPrice(card);
  }

  // ---------- the squad ----------
  const fit = (save, id) => LOANS.has(id) || Boolean(mine(save, id) && !save.league.hurt[id]);
  const strength = cards => cards.reduce((sum, c) => sum + rating(c), 0) / cards.length + chemistry(cards).bonus;
  function best(save, not = []) {
    const free = owned(save).filter(c => fit(save, c.id) && !not.includes(c.id)), tries = [free.slice(0, SQUAD)];
    for (const { id } of STUDS) { // a stud together can beat three better strangers
      const own = free.filter(c => c.stud === id); if (own.length < 2) continue;
      const pair = own.slice(0, 2); tries.push(own.slice(0, SQUAD), [...pair, ...free.filter(c => !pair.includes(c)).slice(0, 1)]);
    }
    return tries.filter(t => t.length === tries[0].length).reduce((a, b) => (strength(b) > strength(a) ? b : a)).map(c => c.id);
  }
  /** Three that can start: those of ids that are there and fit, then the best of the others, then loans. Places are kept. */
  function ready(save, ids) {
    const out = Array.from({ length: SQUAD }, (_, k) => (fit(save, ids[k]) && ids.indexOf(ids[k]) === k ? ids[k] : null));
    const spare = [...(out.some(Boolean) ? owned(save).filter(c => fit(save, c.id) && !out.includes(c.id)).map(c => c.id) : best(save)), ...[...LOANS.keys()].filter(id => !out.includes(id))];
    return out.map(id => id || spare.shift());
  }
  /** The squad with its loan horses taken out, so that their places go to horses of your own when there are some. */
  const ownPlaces = save => Array.from({ length: SQUAD }, (_, k) => (LOANS.has(save.league.squad[k]) ? null : save.league.squad[k]));
  /** The three who would start now, as cards with their ids. */
  const squad = save => ready(save, save.league.squad).map(id => told(id, horse(save, id)));
  /** Keeps what was chosen, in its places. Places left empty, or given to a horse that is away or not yours, go to loan horses. */
  function pickSquad(save, ids) {
    const list = Array.isArray(ids) ? ids : [], out = Array.from({ length: SQUAD }, (_, k) => (fit(save, list[k]) && list.indexOf(list[k]) === k ? list[k] : null));
    const loans = [...LOANS.keys()].filter(id => !out.includes(id));
    return save.league.squad = out.map(id => id || loans.shift());
  }
  const bestSquad = save => (save.league.squad = ready(save, []));

  // ---------- the league ----------
  const RIVALS = ['Hoof Hearted', 'The Glue Dodgers', 'Unstable Stables', 'Hay Fever Pitch', 'Furlong and Winding', 'Sons of Pitches', 'Trot Stars', 'Colt Following', 'Bridle Party', 'The Neigh Sayers', 'Saddle Soap Opera',
    'Last Will and Trotament', 'Gallop Poll', 'Oat Couture', 'Manes and Grievances', 'Stirrup Trouble', 'Fetlock and Load', 'Pasture Bedtime', 'Knackers Yard Athletic', 'Real Muddrid', 'Bay Watch', 'Foal Play', 'Withers and Sons, Undertakers', 'Inter Mittent'];
  /** The rivals' horses have names of their own, so the commentator never has two of one name. */
  const THEIRS = ['Passive Aggression', 'Lukewarm Tea', 'Kneel Before Todd', 'Trojan', 'Unexpected Item', 'Baggage Claim', 'Spare Key', 'Cold Chips', 'Gravel', 'Nigel', 'Hostile Takeover', 'Decaf', 'Mandatory Fun', 'Lost Property', 'Sir Limps',
    'Half a Sandwich', 'Previous Owner', 'Deputy Horse', 'Mystery Stain', 'Out of Office', 'Carol', 'Wasp in the Car', 'Parking Dispute', 'Loose Tile', 'Horse Two', 'Clive', 'Broken Umbrella', 'Seventh Coffee', 'Nettle Soup', 'Quiet Carriage',
    'Overdue Book', 'Wobbly Table', 'Small Print', 'Bus Replacement', 'Sudden Geese', 'Beige', 'Third Attempt', 'Sharon', 'Dentist at Nine', 'Speed Bump'];
  /** By division, from 1: what the rivals are worth, and what a win pays. */
  const LEVEL = [84, 78, 72, 66, 60, 54, 48, 43], WIN = [600, 430, 310, 225, 160, 115, 80, 60];
  const prize = division => ({ won: WIN[division - 1], drawn: Math.round(WIN[division - 1] * 0.6 / 5) * 5, lost: Math.round(WIN[division - 1] / 3 / 5) * 5 });
  const POINTS = [9, 6, 4, 3, 2, 1];
  const raceSeed = save => mix(save.seed, 404, save.league.races);

  /** The next race: always the same one until it has been run. */
  function fixture(save) {
    const { division, season, played } = save.league, seed = raceSeed(save), rng = random(mix(seed, 505)), names = [...THEIRS], stud = pick(rng, STUDS).id;
    // Six different rivals in a season, a little better each time.
    const list = [...RIVALS], order = random(mix(save.seed, 606, season)); for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(order() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const level = LEVEL[division - 1] + (played - (SEASON - 1) / 2) * 0.6 + rng() * 2 - 1, lean = rng() * 6;
    const horses = [lean, 0, -lean].map(off => {
      const want = clamp(level + off, 1, 90), rarity = pick(rng, RARITIES.filter(r => r.id !== 'legendary' && want >= r.least && want <= r.most).concat(want > RANGE.epic[1] ? RARITY.get('epic') : [])).id;
      const card = make(rng, want, rarity, names, rng() < 0.5 ? stud : undefined); names.splice(names.indexOf(card.name), 1);
      return { ...card, rating: rating(card) };
    });
    return { seed, division, season, number: played + 1, rival: { name: list[played], rating: Math.round(horses.reduce((sum, h) => sum + h.rating, 0) / SQUAD), horses } };
  }
  /** Six horses as Horses.field gives them, with whose they are. three: ids, or cards with ids. The rivals' chemistry is already in their ratings. */
  function lineup(save, fix, three = squad(save)) {
    const ids = three.map(x => (object(x) ? x.id : x)), rng = random(mix(fix.seed, 707)), cards = ids.map(id => told(id, horse(save, id) || LOANS.get('loan-0'))), { bonus } = chemistry(cards);
    const one = (card, own, id) => {
      const h = { name: card.name, sex: card.sex, quirk: card.quirk, speed: toSpeed(card.speed + (own ? bonus / WEIGHTS.speed : 0)), footing: toFooting(card.footing), heart: toHeart(card.heart), coat: card.coat, parent: null };
      return { ...h, family: family(rng, h), mine: own, id, card };
    };
    const horses = [...cards.map((c, k) => one(c, true, ids[k])), ...fix.rival.horses.map(c => one(c, false, null))];
    for (let i = horses.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [horses[i], horses[j]] = [horses[j], horses[i]]; }
    return { horses: horses.map((h, i) => ({ ...h, number: i + 1, cloth: CLOTHS[i] })) };
  }

  /** Writes the race down before it is run, so leaving in the middle does not undo it. Gives false when one is already under way. */
  function begin(save) {
    const { league } = save; if (league.pending) return false;
    league.squad = ready(save, league.squad);
    league.pending = { squad: [...league.squad], cheers: [], seed: raceSeed(save) };
    return true;
  }
  function cheered(save, { step, i }) {
    const p = save.league.pending; if (!p || p.cheers.length >= CHEERS || !goodCheer({ step, i })) return false;
    p.cheers.push({ step, i }); return true;
  }
  /** Puts a race that has been run into the books, or gives null when there is none. seed: the race it was, if another tab may have moved on. */
  function settle(save, order, deaths, seed = null) {
    const { league } = save, p = league.pending; if (!p || (seed !== null && seed !== p.seed)) return null;
    const fix = fixture(save), { division } = league, { horses } = lineup(save, fix, p.squad);
    const table = horses.map((h, i) => { const at = order.indexOf(i); return { i, id: h.id, name: h.name, mine: h.mine, place: at + 1, points: POINTS[at] || 0 }; })
      .sort((a, b) => (a.place || 9) - (b.place || 9));
    const sum = own => table.filter(r => r.mine === own).reduce((n, r) => n + r.points, 0), ours = sum(true), theirs = sum(false);
    const result = ours > theirs ? 'won' : ours === theirs ? 'drawn' : 'lost';
    for (const id of Object.keys(league.hurt)) if (--league.hurt[id] < 1) delete league.hurt[id];
    const hurt = deaths.map(d => horses[d.i]).filter(h => h?.mine && mine(save, h.id)).map(h => h.id);
    for (const id of hurt) league.hurt[id] = AWAY;
    league.pending = null; league.races++; league.played++; league[result]++; league.points += result === 'won' ? 3 : result === 'drawn' ? 1 : 0;
    const end = league.played < SEASON ? null : endSeason(save);
    league.squad = ready(save, ownPlaces(save));
    return { seed: p.seed, division, rival: fix.rival.name, mine: ours, theirs, result, carrots: prize(division)[result], table, hurt, season: end };
  }
  /** Four wins go up, or take the title in division 1. Who only stays gets a pack for turning up more often than not. */
  function endSeason(save) {
    const { league } = save, { division, points, season } = league;
    const result = points >= UP ? (division === 1 ? 'champion' : 'up') : points <= DOWN && division < LOWEST ? 'down' : 'stay';
    const kind = result === 'champion' ? 'velvet' : result === 'up' ? (division > 5 ? 'nosebag' : 'horsebox') : result === 'stay' && points > 6 ? 'paper' : null;
    if (kind) grant(save, `season-${season}`, kind);
    if (result === 'champion') league.titles++;
    league.division += result === 'up' ? -1 : result === 'down' ? 1 : 0;
    Object.assign(league, { season: season + 1, played: 0, points: 0, won: 0, drawn: 0, lost: 0 });
    return { finished: true, result, [result]: true, points, from: division, division: league.division, pack: kind };
  }
  /** A race that was left half way is run to its end, cheers and all. Gives what settle() wants, or null when there is none. */
  function finishPending(save) {
    const p = save.league.pending; if (!p) return null;
    const { horses } = lineup(save, fixture(save), p.squad);
    return { horses, seed: p.seed, ...run(horses, [], p.seed, p.cheers) };
  }

  const api = { START, SQUAD, SEASON, UP, DOWN, AWAY, POINTS, WEIGHTS, RARITIES, RARITY, STUDS, STUD, LEGENDS, LOANS, PACKS, rating, sellPrice, chemistry, prize,
    blank, load, grant, open, unopened, owned, horse, sell, squad, pickSquad, bestSquad, fixture, lineup, begin, cheered, settle, finishPending };
  if (inNode) module.exports = api;
  else root.Stable = api;
})(typeof window !== 'undefined' ? window : globalThis);
