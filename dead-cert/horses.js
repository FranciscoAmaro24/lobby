/* Who runs: names, stats, quirks and families. The same seed always gives the same horses. No DOM. */
(root => {
  'use strict';
  /** Random numbers from a seed (mulberry32), so a race can be run again exactly. */
  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /** One seed out of several numbers. */
  function mix(...numbers) {
    let h = 2166136261;
    for (const n of numbers) { h = Math.imul(h ^ (n >>> 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; }
    return h >>> 0;
  }
  const pick = (rng, list) => list[Math.floor(rng() * list.length)];

  const NAMES = ['Gerald', 'Kevin', 'Buttered Toast', 'Tax Evasion', 'Mildly Concerned', 'Soup of the Day', 'Unpaid Intern', 'Divorce Lawyer',
    'Mane Character', 'Stable Genius', 'Forty Minutes Late', 'Sir Trots a Lot', 'Neigh Sayer', 'Regrettable Tattoo', 'Second Breakfast', 'Lasagne',
    'Reply All', 'Legally a Boat', 'Hot Garbage', 'Emotional Damage', 'Brenda from Accounts', 'Free Parking', 'Wet Sock', 'Hoof Knows',
    'Discount Pegasus', 'Loud Chewing', 'Grandma\'s Secret', 'Big Dave', 'Slightly Damp', 'Terms and Conditions', 'Cheese Incident', 'Left on Read',
    'Moist Thunder', 'Unread Emails', 'Oat Dealer', 'Falafel Emergency', 'Bad Decision', 'Gluten', 'Rental Car', 'Midlife Crisis',
    'Third Wheel', 'Expired Yoghurt', 'Pony Soprano', 'Al Capony', 'Usain Colt', 'Hay Fever', 'Maple Stirrup', 'Trotsky',
    'No Refunds', 'Suspicious Mole', 'Karaoke Night', 'Professor Biscuit', 'Damp Handshake', 'Wrong Meeting', 'Duke of Gravy', 'Password123',
    'Sad Trombone', 'Airport Sandwich', 'Lord Farquine', 'Clip Clopatra', 'Seabiscoff', 'Nacho Horse', 'Unskippable Ad', 'Budget Airline', 'Mazel Trot', 'Uncle Sam', 'Cristiano Ronaldhoof'];

  /** What is odd about a horse. speed is metres a second; trip and die multiply the chances at a fence; moods are weights. */
  const QUIRKS = [
    { id: 'plain', label: 'Normal horse', text: 'Nothing wrong at all. Suspicious.', weight: 2 },
    { id: 'ghost', label: 'Already dead', text: 'Goes straight through fences. Cannot die twice.', speed: -0.62, trip: 0, die: 0, act: 0 },
    { id: 'skates', label: 'On roller skates', text: 'Faster than it looks. Cannot really stop, or jump.', speed: 0.42, trip: 1.5, die: 1.7 },
    { id: 'rocket', label: 'Rocket strapped on', text: 'Goes off once. Nobody knows when.', speed: -0.85 },
    { id: 'beans', label: 'Beans for breakfast', text: 'Runs in short, loud bursts.', speed: -0.35, moods: { beans: 9 } },
    { id: 'coat', label: 'Two ponies in a coat', text: 'The back half has other plans.', speed: 0.2, trip: 1.7, die: 0.5 },
    { id: 'guys', label: 'Three guys in a costume', text: 'Not a horse. The one in the middle keeps getting calls.', speed: 0.42, trip: 1.35, die: 0.7, moods: { phone: 5 } },
    { id: 'dreamer', label: 'Daydreamer', text: 'Faster than it looks, until there is a butterfly.', speed: 0.5, moods: { butterfly: 6 } },
    { id: 'mummy', label: 'Family favourite', text: 'Your cheers work twice as well.', cheer: 2 },
    { id: 'zebra', label: 'Clearly a zebra', text: 'Nobody wants to be the one to say it.' },
    { id: 'old', label: 'Aged 31', text: 'Slower than it looks, but hardly ever falls over.', speed: -0.42, trip: 0.3, die: 0.35 },
    { id: 'blind', label: 'Runs with eyes shut', text: 'Faster than it looks, because fear is something you see.', speed: 0.3, trip: 1.35, die: 1.5 },
    { id: 'unicorn', label: 'Unicorn', text: 'The horn is glued on, but it counts in a photo finish.', nose: 1.6 },
  ];
  /** Not drawn from the hat: the child of a horse that died here. */
  const REVENGE = { id: 'revenge', label: 'Here for revenge', text: 'Lost a parent on this track.', speed: 0.45 };
  const QUIRK = new Map([...QUIRKS, REVENGE].map(q => [q.id, q]));

  /** The saddlecloth colours that racecourses use for 1 to 6. */
  const CLOTHS = [{ back: '#d3222a', ink: '#fff' }, { back: '#f6f4ec', ink: '#1b1b1b' }, { back: '#1f4fb4', ink: '#fff' },
    { back: '#f4c61e', ink: '#1b1b1b' }, { back: '#16844a', ink: '#fff' }, { back: '#1b1b1b', ink: '#f4c61e' }];
  const COATS = [['#7a4526', '#2b1a12'], ['#a8683a', '#f0dcb4'], ['#3b2a23', '#15100e'], ['#c9b79c', '#6d5b48'], ['#8d8f96', '#3f4148'], ['#d9a35c', '#fff3d6'], ['#5b3a2e', '#d8c3a0'], ['#e6e0d6', '#a59c90']];

  const HE = { he: 'he', him: 'him', his: 'his', parent: 'Dad', child: 'son' }, SHE = { he: 'she', him: 'her', his: 'her', parent: 'Mum', child: 'daughter' };
  const words = sex => (sex === 'm' ? HE : SHE);
  /** Puts a horse into a sentence: {name}, {he}, {him}, {his}, {parent}, {child}; a capital first letter gives a capital. */
  function fill(text, horse, more = {}) {
    const all = { ...words(horse.sex), name: horse.name, ...more };
    return text.replace(/\{(\w+)\}/g, (whole, k) => {
      const lower = k[0].toLowerCase() + k.slice(1), v = all[k] ?? all[lower];
      return v === undefined ? whole : k === lower ? String(v) : String(v)[0].toUpperCase() + String(v).slice(1);
    });
  }

  /** Four relatives in the stand. The first is the closest, and speaks at a funeral. */
  function family(rng, horse) {
    const partner = { role: rng() < 0.5 ? 'wife' : 'husband', hat: 'fascinator', size: 1 };
    if (partner.role === 'husband') partner.hat = 'bowler';
    const rest = [
      { role: 'child', hat: 'propeller', size: 0.68 }, { role: 'child', hat: 'none', size: 0.6 },
      { role: 'gran', hat: 'bonnet', size: 0.88 }, { role: 'grandad', hat: 'cap', size: 0.9 },
      { role: 'mum', hat: 'fascinator', size: 1 }, { role: 'dad', hat: 'cap', size: 1.05 },
      { role: 'accountant', hat: 'bowler', size: 0.95 }, { role: 'cousin', hat: 'party', size: 0.95 },
    ];
    const chosen = [partner, rest[0]];
    for (const pool = rest.slice(1); chosen.length < 4;) chosen.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    const sign = pick(rng, ['GO {parent}', 'RUN', 'WE LOVE {name}', 'DON\'T DIE', '{name} NO. 1', 'HI {parent}', 'JUMP HIGHER']);
    return chosen.map((m, i) => ({ ...m, coat: rng() < 0.6 ? horse.coat : pick(rng, COATS), sign: i === 1 ? fill(sign, horse).toUpperCase() : null }));
  }

  /** The next name down a family: Gerald, Gerald Junior, Gerald III. */
  function heirName(name) {
    const numerals = ['III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
    if (name.endsWith(' Junior')) return `${name.slice(0, -7)} III`;
    const at = numerals.findIndex(n => name.endsWith(` ${n}`));
    if (at >= 0) return `${name.slice(0, name.lastIndexOf(' '))} ${numerals[at + 1] || 'the Last'}`;
    return name.endsWith(' the Last') ? `${name.slice(0, -9)}, Again` : `${name} Junior`;
  }

  const RUNNERS = 6;
  /** The six horses of a race. heirs run first, in lanes of their own choosing; used names are left out while there are others. */
  function field(seed, { heirs = [], used = [] } = {}) {
    const rng = random(mix(seed, 101)), taken = new Set([...used, ...heirs.map(h => h.name)]);
    const horses = [], quirks = new Set();
    for (let i = 0; i < RUNNERS; i++) {
      const heir = heirs[i], sex = rng() < 0.5 ? 'm' : 'f';
      let name = heir?.name;
      if (!name) {
        const free = NAMES.filter(n => !taken.has(n)), again = NAMES.map(n => `${n} Again`).filter(n => !taken.has(n));
        name = pick(rng, free.length ? free : again.length ? again : NAMES);
      }
      taken.add(name);
      let quirk = REVENGE;
      if (!heir) {
        const left = QUIRKS.filter(q => !quirks.has(q.id)).flatMap(q => Array(q.weight || 1).fill(q));
        quirk = pick(rng, left);
        quirks.add(quirk.id);
      }
      const horse = { name, sex, quirk: quirk.id, speed: 1 + Math.floor(rng() * 5), footing: 1 + Math.floor(rng() * 5), coat: heir?.coat || pick(rng, COATS), parent: heir?.parent || null };
      horse.family = family(rng, horse);
      horses.push(horse);
    }
    for (let i = horses.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [horses[i], horses[j]] = [horses[j], horses[i]]; }
    return horses.map((h, i) => ({ ...h, number: i + 1, cloth: CLOTHS[i] }));
  }

  /** Uncle Sam and his children: missiles find them, and if one does, the Department of Defense takes it out on everybody else (race.js). */
  const isSam = name => /^Uncle Sam\b/.test(name);

  const api = { isSam, random, mix, pick, fill, field, family, heirName, NAMES, QUIRKS, QUIRK, CLOTHS, COATS, RUNNERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Horses = api;
})(typeof window !== 'undefined' ? window : globalThis);
