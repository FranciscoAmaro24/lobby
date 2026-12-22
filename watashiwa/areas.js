/* Watashiwa's areas, from the village outward: what each asks, its enemies, and how many must be beaten there before the
   next one opens. Runs in the page (window.Areas) and in node (the tests). */
(root => {
  const K = typeof module !== 'undefined' && module.exports ? require('../kana-trainer/kana.js') : root.Kana;
  const rows = (...groups) => K.ROWS.filter(r => groups.includes(r.group)).map(r => r.id);
  // health: hits it takes; hit: what it takes off you; seconds: time to answer before it strikes.
  const AREAS = [
    { id: 'village', name: 'Village', rows: rows('basic'), scripts: ['h'], words: false, toOpen: 5, enemies: [
      { kind: 'slime', mode: 'read', health: 40, hit: 15, seconds: 10 },
      { kind: 'crow', mode: 'recall', health: 40, hit: 15, seconds: 10 },
      { kind: 'frog', mode: 'listen', health: 50, hit: 15, seconds: 10 }] },
    { id: 'forest', name: 'Forest', rows: rows('basic', 'voiced', 'combo'), scripts: ['h'], words: false, toOpen: 6, enemies: [
      { kind: 'boar', mode: 'read', health: 60, hit: 20, seconds: 8 },
      { kind: 'owl', mode: 'recall', health: 60, hit: 20, seconds: 8 },
      { kind: 'fox', mode: 'listen', health: 70, hit: 20, seconds: 8 }] },
    { id: 'caves', name: 'Caves', rows: rows('basic', 'voiced', 'combo'), scripts: ['k'], words: false, toOpen: 6, enemies: [
      { kind: 'bat', mode: 'read', health: 80, hit: 25, seconds: 7 },
      { kind: 'golem', mode: 'recall', health: 90, hit: 25, seconds: 7 },
      { kind: 'spider', mode: 'listen', health: 80, hit: 25, seconds: 7 }] },
    { id: 'castle', name: 'Castle', rows: [], scripts: [], words: true, toOpen: 6, enemies: [
      { kind: 'knight', mode: 'word', health: 100, hit: 30, seconds: 12 },
      { kind: 'boss', mode: 'word', health: 200, hit: 35, seconds: 12, boss: true }] },
    { id: 'volcano', name: 'Volcano', rows: rows('basic', 'voiced', 'combo'), scripts: ['h', 'k'], words: false, toOpen: Infinity, enemies: [
      { kind: 'salamander', mode: 'read', health: 120, hit: 35, seconds: 6 },
      { kind: 'imp', mode: 'recall', health: 110, hit: 35, seconds: 6 },
      { kind: 'phoenix', mode: 'listen', health: 120, hit: 35, seconds: 6 },
      { kind: 'dragon', mode: 'read', health: 250, hit: 40, seconds: 6, boss: true }] },
  ];
  /** The Kana facts an area asks in one mode (none for the castle, which asks words). */
  const keys = (area, mode) => area.words ? [] : K.poolKeys(mode, area.scripts, area.rows);
  /** The areas open to someone: the village, then each one after an area where enough were beaten. */
  function open(save) {
    const beaten = save?.beaten || {}, list = [AREAS[0].id];
    for (let i = 1; i < AREAS.length && (beaten[AREAS[i - 1].id] || 0) >= AREAS[i - 1].toOpen; i++) list.push(AREAS[i].id);
    return list;
  }
  const api = { AREAS, keys, open, BY_ID: new Map(AREAS.map(a => [a.id, a])) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Areas = api;
})(typeof window !== 'undefined' ? window : globalThis);
