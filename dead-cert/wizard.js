/* Bobaki, the wizard horse: advice on the race about to be run. He goes by what anyone could work out from the card (prices,
   quirks, footing and gravestones) and by how races work (race.js). The result is already in the seed, but he never looks at it.
   Not all of it is any good: among the sound advice for each race there is some that is wrong, and some that is no use, all said in
   the same voice. Wizard.advice(horses, graves, prices) -> what he has to say, always the same for the same race;
   Wizard.reading(...) -> the same as { text, kind: 'sound' | 'wrong' | 'useless' }, for the tests. No DOM. */
(root => {
  'use strict';
  const inNode = typeof module !== 'undefined' && module.exports, { fill, mix, random } = inNode ? require('./horses.js') : root.Horses, { FENCES } = inNode ? require('./race.js') : root.Race;
  const NAME = 'Bobaki';
  /** What a quirk means for whoever bets or cheers. */
  const QUIRKS = {
    mummy: 'Your voice counts double for {name}. If you mean to cheer at all, cheer for {him}.',
    ghost: '{name} cannot fall, as {he} already did. Not quick, but still there when the others are not. Think Top 2.',
    rocket: '{name} will go off once, somewhere past the first third. Until then {he} looks beaten. Do not panic.',
    skates: '{name} is quick between fences and a disaster at them. All or nothing.',
    blind: '{name} is quick, and sees no fence coming. All or nothing.',
    dreamer: '{name} is the quicker sort, until a butterfly comes. A cheer brings {him} straight back.',
    old: '{name} is slow and hardly ever falls. When the rest are on their backs, {he} strolls past.',
    beans: '{name} runs in bursts. Do not judge {him} by any one moment, or stand behind {him}.',
    coat: '{name} trips a lot and seldom dies of it. A poor bet for a funeral.',
    guys: '{name} is three men. They are quick until the phone rings. A cheer makes them hang up.',
    unicorn: 'In a photo finish, {name} wins by a horn.',
    revenge: '{name} lost a parent here and runs faster for it. Grief is quick.',
  };
  const TOLD = ['mummy', 'ghost', 'revenge', 'rocket', 'skates', 'blind', 'dreamer', 'old', 'coat', 'guys', 'beans', 'unicorn']; // the most useful first
  const lowest = (prices, kind) => prices.reduce((a, p, i) => (p[kind] && (a < 0 || p[kind] < prices[a][kind]) ? i : a), -1);

  /** Of no use to anyone, whatever the race. */
  const USELESS = [
    'The winner will be the horse that finishes first. Write that down.', 'I see a horse. It has four legs. More will come to me.', 'The race will be over sooner than the one after it.',
    '{name} is thinking about hay. So is everyone else. So am I.', 'Beware of a stranger. I cannot say which. You do not know them.', 'Six will start. Fewer may agree that it was a good idea.',
    'The number three is strong today. It is always between two and four.', '{name} will either win or not. I have never been wrong about this.', 'You will lose something soon. It may be a sock.',
    'The grass is green. If it turns another colour, come back at once.', 'I had a vision about {name}, and then I woke up and it was Tuesday.', 'Bet with your heart, or with your head. The hooves are taken.',
  ];
  const SOUND = 4, WRONG = 2, IDLE = 2; // how many of each, for one race
  /** Said with confidence, against what the card says. outsider: the least likely to win; safe: the least likely to die; first: the favourite. */
  const wrong = { // each of them about a horse
    outsider: ['{name} cannot lose today. I have seen it. The price is a mistake, so hurry.', 'Everybody has overlooked {name}. There is no reason for that but envy.'],
    safe: ['I hear an organ, and it is playing for {name}. Bet on the funeral.', 'Say goodbye to {name} while you can. The crystal went black, and it was not the batteries.'],
    first: ['Keep away from {name}. The prices love {him}, and prices know nothing about horses.', '{name} is the favourite only because of the hair.'],
    any: ['Cheer for {name} early, and right before every fence. It calms {him}.', '{name} has only four jumps today. The rest have been cancelled.', 'It is a lucky lane that {name} has. Lanes are everything. Ignore the horse.'],
  };

  function reading(horses, graves, prices) {
    let seed = 11; for (const c of horses.map(h => h.name).join('|')) seed = mix(seed, c.codePointAt(0));
    const rng = random(seed), take = (list, n) => { const from = [...list], out = []; while (out.length < n && from.length) out.push(from.splice(Math.floor(rng() * from.length), 1)[0]); return out; }, anyone = () => Math.floor(rng() * horses.length);
    const most = value => prices.reduce((a, p, i) => (value(p) > value(prices[a]) ? i : a), 0), about = { outsider: most(p => p.win), safe: most(p => p.funeral || Infinity), first: most(p => -p.win), any: anyone() };
    const as = kind => text => ({ kind, text }), lies = take(Object.keys(wrong), WRONG).map(who => fill(take(wrong[who], 1)[0], horses[about[who]]));
    const all = [...take(sound(horses, graves, prices), SOUND).map(as('sound')), ...lies.map(as('wrong')), ...take(USELESS, IDLE).map(t => fill(t, horses[anyone()])).map(as('useless'))];
    return take(all, all.length); // in no order, so that where it comes gives nothing away
  }
  const advice = (...race) => reading(...race).map(r => r.text);

  function sound(horses, graves, prices) {
    const says = [], add = (text, i) => says.push(i === undefined ? text : fill(text, horses[i]));
    const [first, second] = prices.map((_, i) => i).sort((a, b) => prices[a].win - prices[b].win), gap = prices[second].win / prices[first].win, doomed = lowest(prices, 'funeral');
    if (gap > 1.5) add(`The mist is clear for once: {name} stands well above the rest. It will not pay much, and it can still go wrong.`, first);
    else if (gap > 1.15) add(`{name} has the edge, but only an edge. ${fill('{name} is close behind {him}.', horses[first], { name: horses[second].name })}`, first);
    else add(`Nobody rules this race. {name} and ${horses[second].name} are as good as level, so do not put everything on one of them.`, first);
    const safe = lowest(prices, 'place'); add('If you like to keep your carrots, {name} for Top 2 is the calmest bet here. Calm pays little. That is what calm is.', safe);
    if (doomed >= 0) add(doomed === first ? 'The one most likely to win is also the one most likely to be buried: {name}. Speed is like that.' : 'I see a small hat being taken off. If there is a funeral, {name} is the likeliest guest of honour.', doomed);
    const stones = horses.map((_, i) => graves.filter(g => g.lane === i).length), most = stones.indexOf(Math.max(...stones));
    if (stones[most]) add(`Count the jumps, not the legs. {name} has ${FENCES.length + stones[most]} of them, as ${stones[most] === 1 ? 'a gravestone stands' : `${stones[most]} gravestones stand`} in {his} lane.`, most);
    // Of the quirks, two at most: more would be reading out the card.
    for (const id of TOLD.filter(q => horses.some(h => h.quirk === q)).slice(0, 2)) add(QUIRKS[id], horses.findIndex(h => h.quirk === id));
    add('A horse that has been cheered jumps worse at the next fence. Keep your cheers for after the last one, where there is nothing left to fall over but the dead.');
    add('The prices do not know that you will cheer. That is the only secret the bookmaker has not priced.');
    add('The bookmaker keeps a tenth of everything, on every horse alike. No bet here is a bargain. Stake what you would not miss.');
    return says;
  }
  const api = { NAME, QUIRKS, USELESS, WRONG: wrong, sound, reading, advice };
  if (inNode) module.exports = api; else root.Wizard = api;
})(typeof window !== 'undefined' ? window : globalThis);
