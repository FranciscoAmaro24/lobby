/** The apps on the site: the folder each comes from, the localStorage keys kept in the user's account, and what its
 *  larp meter counts, if it has one (the rule itself is in larp.js). */
export const APPS = [
  { id: 'math-trainer', source: '../math-trainer', name: 'Maths trainer', summary: 'Timed mental arithmetic and times tables', keys: ['math-trainer.v1', 'math-trainer.tables.v1'] },
  { id: 'kana-trainer', source: '../kana-trainer', name: 'Kana', summary: 'Hiragana and katakana: read, recall and listen', keys: ['kana-trainer.v1'],
    score: { key: 'kana-trainer.v1', what: 'hiragana and katakana known: three right answers, 1.5 seconds or less, and no recent miss' } },
  { id: 'notebook', source: '../notebook/web', name: 'Notebook', summary: 'Notes, saved as you type', keys: [] },
  { id: 'faces', source: '../faces/web', name: 'Faces', summary: 'Change your face and name', keys: [] },
];
export const KEYS = APPS.flatMap(a => a.keys);
