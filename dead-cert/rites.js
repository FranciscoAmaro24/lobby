/* What a horse believes, and what should happen to it afterwards: who leads the funeral, and burial, ashes or science.
   All of it follows from the name, so nothing is saved: a child has the faith of its parent, and the same horse always the same wishes,
   on every page, on the site, and on graves from before there were any faiths. No DOM. */
(root => {
  'use strict';
  const { mix } = typeof module !== 'undefined' && module.exports ? require('./horses.js') : root.Horses;

  /** ways: what this faith does, each as often as it stands here. Jewish and Muslim horses are always buried. leader: who stands at the grave, and how they look.
   *  tribute: what is thrown or laid there. rise: what goes up at the end. */
  const FAITHS = {
    christian: { label: 'Christian', symbol: 'cross', ways: ['burial', 'burial', 'cremation', 'science'], rise: 'angel', leader: { coat: ['#4a4a52', '#1d1d22'], hat: 'priest', collar: true } },
    jewish: { label: 'Jewish', symbol: 'star', ways: ['burial'], rise: '#ffe9a8', tribute: 'stone', leader: { coat: ['#7a5a42', '#2a1c14'], hat: 'rabbi', scarf: '#f6f4ec' } },
    muslim: { label: 'Muslim', symbol: 'crescent', ways: ['burial'], rise: '#f7f3dc', leader: { coat: ['#9a7650', '#33231a'], hat: 'kufi', scarf: '#f3f1e6' } },
    buddhist: { label: 'Buddhist', symbol: 'wheel', ways: ['cremation', 'cremation', 'cremation', 'burial', 'science'], rise: '#d9d4e4', leader: { coat: ['#a8683a', '#a8683a'], scarf: '#e0831a' } },
    shinto: { label: 'Shinto', symbol: 'torii', ways: ['cremation', 'cremation', 'burial'], rise: '#f6c4d4', leader: { coat: ['#cfc6b6', '#3a342e'], hat: 'eboshi', scarf: '#ffffff' } },
    none: { label: 'Not religious', symbol: null, ways: ['burial', 'cremation', 'science'], rise: 'plain', leader: { coat: ['#8d8f96', '#3f4148'], hat: 'bowler', scarf: '#5a6a78' } },
  };
  /** Who believes what. Chosen by hand, and only for names that make no joke together with a faith; everyone else is not religious. */
  const MEMBERS = {
    christian: ['Gerald', 'Brenda from Accounts', 'Big Dave', 'Grandma\'s Secret', 'Second Breakfast', 'Sir Trots a Lot', 'Duke of Gravy', 'Soup of the Day'],
    jewish: ['Mazel Trot', 'Professor Biscuit', 'Mane Character', 'Hoof Knows', 'Seabiscoff', 'Karaoke Night', 'Airport Sandwich'],
    muslim: ['Kevin', 'Usain Colt', 'Stable Genius', 'Reply All', 'Free Parking', 'Hay Fever', 'Buttered Toast'],
    buddhist: ['Mildly Concerned', 'Left on Read', 'Unread Emails', 'Wrong Meeting', 'Rental Car', 'Legally a Boat', 'Third Wheel'],
    shinto: ['Forty Minutes Late', 'Neigh Sayer', 'Maple Stirrup', 'Sad Trombone', 'Slightly Damp', 'Budget Airline', 'Discount Pegasus'],
  };
  const FAITH = new Map(Object.entries(MEMBERS).flatMap(([faith, names]) => names.map(n => [n, faith])));
  /** What someone always has on, and what the card says about them. cheers: what their family shouts at every fence they clear. */
  const KNOWN = {
    'Mazel Trot': { hat: 'kippah' },
    'Uncle Sam': { hat: 'unclesam', note: 'Missiles find {him}. If one does, the Department of Defense will blame everyone else on the track.' },
    'Cristiano Ronaldhoof': { hat: 'cr7', note: 'Also known as CR7. Practises the celebration more than the running.', cheers: ['SUIIII!', 'SUIIIIIII!', 'Seven! Seven! Seven!'] },
  };
  const WISH = { burial: 'Wants to be buried.', cremation: 'Wants to be cremated.', science: 'Leaves {his} body to science.' };
  const TITLE = { burial: 'burial', cremation: 'cremation' };

  /** Gerald III is still a Gerald. */
  function house(name) {
    let n = name, was;
    do { was = n; n = n.replace(/(,? Again| Junior| (III|IV|V|VI|VII|VIII|IX|X)| the Last)$/, ''); } while (n !== was);
    return n;
  }
  const known = new Map();
  /** All there is to know, from a name: { faith, way, label, symbol, leader, tribute, rise, wish, title, memorial, hat, note, cheers }. */
  function of(name = '') {
    if (known.has(name)) return known.get(name);
    const first = house(name), faith = FAITH.get(first) || 'none', f = FAITHS[faith], way = f.ways[mix(909, ...[...name].map(c => c.codePointAt(0))) % f.ways.length], science = way === 'science';
    const r = Object.freeze({ faith, way, label: f.label, symbol: f.symbol, leader: f.leader, tribute: f.tribute || 'flower', rise: science ? 'scholar' : f.rise, wish: WISH[way], hat: null, note: '', cheers: null, ...(Object.hasOwn(KNOWN, first) ? KNOWN[first] : {}),
      title: science ? 'Given to science' : faith === 'none' ? `A ${TITLE[way]} without religion` : `A ${f.label} ${TITLE[way]}`, memorial: science ? 'plaque' : 'gravestone' });
    if (known.size > 500) known.clear();
    known.set(name, r); return r;
  }
  const api = { FAITHS, MEMBERS, of, house };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rites = api;
})(typeof window !== 'undefined' ? window : globalThis);
