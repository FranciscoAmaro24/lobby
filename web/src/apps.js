/** The apps on the site: the folder each comes from, the localStorage keys kept in the user's account, and what its
 *  larp meter counts, if it has one (the rule itself is in larp.js).
 *  hidden: not on the home page.
 *  icon is what goes inside a 32 by 32 SVG drawn in lines (.icon in home.css). */
export const APPS = [
  { id: 'math-trainer', source: '../math-trainer', name: 'Robaki Bobaki', summary: 'Timed mental arithmetic and times tables',
    icon: '<path d="M10 5v10M5 10h10M25 5 7 27M18 23h10"/>', keys: ['math-trainer.v1', 'math-trainer.tables.v1'] },
  { id: 'kana-trainer', source: '../kana-trainer', name: 'Kana', summary: 'Hiragana and katakana: read, recall, listen and speak',
    icon: '<text x="16" y="26" text-anchor="middle" lang="ja">あ</text>', keys: ['kana-trainer.v1', 'kana-trainer.tr.v1'],
    score: { key: 'kana-trainer.v1', what: 'hiragana and katakana known: three right answers, 2 seconds or less, and no recent miss' } },
  { id: 'kanji-trainer', source: '../kanji-trainer', name: 'Kanji', summary: 'The kanji of JLPT N5 and N4: meaning, reading, recall and listen',
    icon: '<text x="16" y="26" text-anchor="middle" lang="ja">字</text>', keys: ['kanji-trainer.v1'],
    score: { key: 'kanji-trainer.v1', what: 'kanji known in any mode: three right answers, quick enough, and no recent miss' } },
  { id: 'divide-170', source: '../divide-170', name: 'Divide by 170', summary: 'Type a number and see it divided by 170',
    icon: '<path d="M5 16h22"/><circle cx="16" cy="8" r="2"/><circle cx="16" cy="24" r="2"/>', keys: [] },
  { id: 'notebook', source: '../notebook/web', name: 'Notebook', summary: 'Notes shared by everyone in the lobby',
    icon: '<path d="M5 5h22v22H5zM5 10h22M10 16h12M10 21h7"/>', keys: [] },
  { id: 'faces', source: '../faces/web', name: 'Faces', summary: 'Change your face and name',
    icon: '<circle cx="16" cy="16" r="11.5"/><path d="M12 12.5v1.5M20 12.5v1.5M10.5 19a6.5 6.5 0 0 0 11 0"/>', keys: [] },
  { id: 'watashiwa', source: '../watashiwa', name: 'Watashiwa', summary: 'Walk a pixel island and duel in Japanese',
    icon: '<path d="M16 4 27 10v12l-11 6-11-6V10zM5 10l11 6 11-6M16 16v12"/>', keys: ['watashiwa.v1', 'kana-trainer.v1'] },
  { id: 'dead-cert', source: '../dead-cert', name: 'Dead Cert', summary: 'Bet pretend carrots on horses that explode',
    icon: '<path d="M8 27V17c0-6 4-10 9-11l2-3 2 4 6 8-3 4-6-3c-1 4 1 6 1 11z"/><path d="M19.5 10.5v1.5"/>', keys: ['dead-cert.v1', 'dead-cert.prizes.v1', 'dead-cert.levels.v1', 'dead-cert.career.v1'] },
  { id: 'horse-court', source: '../horse-court', name: 'Neigh, Your Honour', summary: 'Shout OBJECTION! at lying horses, for carrots',
    icon: '<path d="M6 11 13 4l9 9-7 7zM18.5 16.5 28 26M4 28h13"/>', keys: ['horse-court.v1'] },
  { id: 'prompt-course', source: '../prompt-course', name: 'Megaprompt', summary: 'A course in prompting loudly, in six lessons',
    icon: '<path d="M5 13v7h5l13 6V7l-13 6zM10 13v7M12 21l2 6h3l-2-5M26.5 13.5v6"/>', keys: ['prompt-course.v1'], hidden: true },
];
export const KEYS = [...new Set(APPS.flatMap(a => a.keys))]; // two apps may keep the same key (Watashiwa writes Kana's)
