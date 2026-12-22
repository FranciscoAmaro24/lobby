/* Everything found so far, for the inventory: each kana met (in each script), and each word met, from Kana's own saved
   progress (kana-trainer.v1). Runs in the page (window.Found) and in node (the tests). */
(root => {
  const MODES = ['read', 'recall', 'listen'];
  /** progress: Kana's saved progress ({ facts, words }). Kana in chart order, hiragana first; words in the word list's order. */
  function list(K, W, progress) {
    const facts = progress?.facts || {}, results = progress?.words || {};
    const kana = [];
    for (const script of ['h', 'k']) for (const item of K.ITEMS) {
      const fs = MODES.map(m => K.fact(facts, K.factKey(m, script, item))).filter(f => f.seen);
      if (!fs.length) continue;
      kana.push({ script, text: K.kana(item, script), romaji: item.romaji, state: fs.some(f => f.known) ? 'known' : 'met' });
    }
    const words = W.WORDS.filter(w => results[w.id]).map(w => ({ id: w.id, romaji: w.romaji, meaning: w.meaning, said: results[w.id].said || 0, right: results[w.id].right || 0 }));
    return { kana, words };
  }
  const api = { list };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Found = api;
})(typeof window !== 'undefined' ? window : globalThis);
