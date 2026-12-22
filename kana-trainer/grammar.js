/* The Grammar tab: short lessons on the parts that hold a Japanese sentence together, each with examples to hear and a
   small check, not timed and not counted. Japanese only. The lessons are data, so node tests them (grammar.test.js).
   An example is a list of words; a particle said differently from how it is written is [kana, how it is said]. */
(function (root) {
  'use strict';
  const inNode = typeof module !== 'undefined' && module.exports;
  const W = inNode ? require('./words.js') : root.KanaWords;

  const BLANK = '＿';
  const PARTICLES = new Set(['は', 'が', 'を', 'に', 'へ', 'で', 'と', 'も', 'の', 'か', 'よ', 'ね']);
  const GRAMMAR = new Set(['です', 'でした', 'じゃ', 'ありません']);
  // Words the examples use that are not in the word list, each with the word it comes from.
  const EXTRA = {
    わたし: 'わたし', これ: 'これ', それ: 'それ', あれ: 'あれ', どれ: 'どれ', なん: 'なん', すき: 'すき', いたい: 'いたい', いい: 'いい',
    にちようび: 'にちようび', います: 'いる',
    たべます: 'たべる', たべました: 'たべる', たべません: 'たべる', のみます: 'のむ', かきます: 'かく', よみます: 'よむ',
    みます: 'みる', みました: 'みる', みません: 'みる', みる: 'みる', いきます: 'いく', ねます: 'ねる',
  };
  // Checked against JMdict (through jisho.org) for reading and common use, like the word list.
  const CHECKED = new Set(['わたし', 'いる', 'すき', 'いたい', 'にちようび', 'なん', 'これ', 'それ', 'あれ', 'どれ', 'いい']);
  const WA = ['は', 'wa'], O = ['を', 'o'], E = ['へ', 'e'];
  const ex = (en, ...words) => ({ words, en });
  const check = (en, words, options, answer) => ({ words, en, options, answer });

  const LESSONS = [
    { id: 'order', title: 'Sentence order', explain: 'The verb comes last. Before it come the things it is about, each followed by a small word, a particle, that says what it is doing in the sentence. So the order of the rest can change; the particles keep it clear.',
      examples: [ex('I eat sushi.', 'わたし', WA, 'すし', O, 'たべます'), ex('The cat drinks water.', 'ねこ', 'が', 'みず', O, 'のみます')],
      check: check('I read a book.', ['わたし', WA, 'ほん', O, BLANK], ['よみます', 'ほん', 'わたし', 'を'], 'よみます') },
    { id: 'wa', title: 'は: what the sentence is about', said: 'Written は (ha), said “wa”.', explain: 'は marks the topic: what you are talking about. “As for me, …”. It is written with the kana for ha, but as this particle it is always said wa. That is why watashi wa is spelled わたしは.',
      examples: [ex('I am a student.', 'わたし', WA, 'がくせい', 'です'), ex('It is cold today.', 'きょう', WA, 'さむい', 'です'), ex('This is a book.', 'これ', WA, 'ほん', 'です')],
      check: check('I am a teacher.', ['わたし', BLANK, 'せんせい', 'です'], ['は', 'を', 'へ', 'で'], 'は') },
    { id: 'o', title: 'を: what is done to', said: 'Written を (wo), said “o”.', explain: 'を marks the object: the thing that is eaten, drunk, read, watched. It is only ever used as this particle, and it is said o.',
      examples: [ex('I drink coffee.', 'コーヒー', O, 'のみます'), ex('I write a letter.', 'てがみ', O, 'かきます'), ex('I watch a film.', 'えいが', O, 'みます')],
      check: check('I read a book.', ['ほん', BLANK, 'よみます'], ['を', 'へ', 'と', 'か'], 'を') },
    { id: 'e-ni', title: 'へ and に: where to, and when', said: 'へ as a particle is written he, said “e”.', explain: 'へ says the direction you go in, and is said e. に says where something goes or is, and the time it happens. For going somewhere both work.',
      examples: [ex('I go to Japan.', 'にほん', E, 'いきます'), ex('I go to school.', 'がっこう', 'に', 'いきます'), ex('On Sunday I go to the park.', 'にちようび', 'に', 'こうえん', E, 'いきます')],
      check: check('I go to the station.', ['えき', BLANK, 'いきます'], ['へ', 'を', 'の', 'か'], 'へ') },
    { id: 'ga', title: 'が: who or what does it', explain: 'が marks the subject, often something new or something you are pointing out. It is also used with likes, and with what hurts or what there is.',
      examples: [ex('There is a cat.', 'ねこ', 'が', 'います'), ex('I like sushi.', 'すし', 'が', 'すき', 'です'), ex('My head hurts.', 'あたま', 'が', 'いたい', 'です')],
      check: check('There is a dog.', ['いぬ', BLANK, 'います'], ['が', 'を', 'へ', 'で'], 'が') },
    { id: 'no', title: 'の: of, and \'s', explain: 'の joins two nouns: the first one owns or describes the second. わたしの is “my”.',
      examples: [ex('It is my book.', 'わたし', 'の', 'ほん', 'です'), ex('A friend\'s car.', 'ともだち', 'の', 'くるま'), ex('A Japanese teacher.', 'にほんご', 'の', 'せんせい')],
      check: check('It is my bag.', ['わたし', BLANK, 'かばん', 'です'], ['の', 'を', 'へ', 'で'], 'の') },
    { id: 'to', title: 'と: and, with', explain: 'と joins nouns into a complete list (“bread and eggs”), and says who you do something with.',
      examples: [ex('Bread and eggs.', 'パン', 'と', 'たまご'), ex('I go with a friend.', 'ともだち', 'と', 'いきます')],
      check: check('There is a dog and a cat.', ['いぬ', BLANK, 'ねこ', 'が', 'います'], ['と', 'を', 'へ', 'で'], 'と') },
    { id: 'mo', title: 'も: also', explain: 'も means “too” or “also”. It takes the place of は, が or を.',
      examples: [ex('I am a student too.', 'わたし', 'も', 'がくせい', 'です'), ex('I drink coffee too.', 'コーヒー', 'も', 'のみます')],
      check: check('This is a book too.', ['これ', BLANK, 'ほん', 'です'], ['も', 'を', 'へ', 'の'], 'も') },
    { id: 'de', title: 'で: where it happens, and with what', explain: 'で says where an action happens, and what you do it with or travel by.',
      examples: [ex('I eat at a restaurant.', 'レストラン', 'で', 'たべます'), ex('I go by train.', 'でんしゃ', 'で', 'いきます'), ex('I write with a pencil.', 'えんぴつ', 'で', 'かきます')],
      check: check('I go by bus.', ['バス', BLANK, 'いきます'], ['で', 'を', 'が', 'の'], 'で') },
    { id: 'ka', title: 'か: questions', explain: 'か at the end makes a question, with no change in the order of words. なん is “what”.',
      examples: [ex('Are you a student?', 'がくせい', 'です', 'か'), ex('Do you drink coffee?', 'コーヒー', O, 'のみます', 'か'), ex('What is this?', 'これ', WA, 'なん', 'です', 'か')],
      check: check('Is it tasty?', ['おいしい', 'です', BLANK], ['か', 'を', 'へ', 'の'], 'か') },
    { id: 'yo-ne', title: 'よ and ね: at the end', explain: 'ね asks the other person to agree: “isn\'t it?”. よ tells them something they may not know: “you know”.',
      examples: [ex('It is tasty, isn\'t it?', 'おいしい', 'です', 'ね'), ex('It will rain tomorrow, you know.', 'あした', WA, 'あめ', 'です', 'よ')],
      check: check('It is cold, isn\'t it?', ['さむい', 'です', BLANK], ['ね', 'を', 'へ', 'が'], 'ね') },
    { id: 'desu-masu', title: 'です and ます: now, before, not', explain: 'です (is) and the ます ending of verbs are the polite forms. For the past, です becomes でした and ます becomes ました. For not, ます becomes ません, and です becomes じゃ ありません.',
      examples: [ex('I ate sushi.', 'すし', O, 'たべました'), ex('I do not eat meat.', 'にく', O, 'たべません'), ex('I was a student.', 'がくせい', 'でした'), ex('I am not a teacher.', 'せんせい', 'じゃ', 'ありません')],
      check: check('Yesterday I watched a film.', ['きのう', 'えいが', O, BLANK], ['みました', 'みます', 'みません', 'みる'], 'みました') },
    { id: 'kore', title: 'これ, それ, あれ, どれ', explain: 'これ is this, near me. それ is that, near you. あれ is that over there, away from us both. どれ asks which.',
      examples: [ex('This is a pen.', 'これ', WA, 'ペン', 'です'), ex('What is that (by you)?', 'それ', WA, 'なん', 'です', 'か'), ex('That over there is a mountain.', 'あれ', WA, 'やま', 'です')],
      check: check('That over there is the sea.', [BLANK, WA, 'うみ', 'です'], ['あれ', 'これ', 'それ', 'どれ'], 'あれ') },
  ];

  const word = w => (Array.isArray(w) ? w[0] : w);
  /** The example as it is written, with a full stop. */
  const text = e => e.words.map(word).join('') + '。';
  /** How the example is said, word by word, by Kana's own rules. */
  const romaji = e => e.words.map(w => (Array.isArray(w) ? w[1] : w === BLANK ? '___' : W.romaji(w))).join(' ');
  const mark = (c, given) => ({ right: given === c.answer, answer: c.answer });

  /** The tab. say(text) speaks Japanese, when there is a voice. */
  function create({ node, say, hush, hasVoice }) {
    const { el } = root.UI;
    let open = null;
    const play = e => el('button', { type: 'button', class: 'example', lang: 'ja', 'aria-label': `${text(e)} ${e.en}`, onclick: () => say(text(e).replace(/[＿]/g, '')) },
      el('span', { class: 'jp' }, e.words.map(word).join(' ')), el('span', { class: 'romaji' }, romaji(e)), el('span', { class: 'en' }, e.en));
    function lesson(l) {
      const result = el('p', { class: 'result', 'aria-live': 'polite' });
      const options = el('div', { class: 'options' }, ...l.check.options.map(o => el('button', { type: 'button', lang: 'ja', onclick: ev => {
        const r = mark(l.check, o);
        for (const b of options.children) { b.disabled = true; b.classList.toggle('answer', b.textContent === r.answer); }
        ev.currentTarget.classList.add(r.right ? 'right' : 'wrong');
        result.textContent = r.right ? 'Right.' : `It is ${r.answer}.`;
        if (hasVoice()) say(l.check.words.map(w => (w === BLANK ? r.answer : word(w))).join(''));
      } }, o)));
      return el('article', { class: 'lesson' },
        el('h2', {}, l.title), l.said ? el('p', { class: 'said' }, l.said) : null, el('p', {}, l.explain),
        el('div', { class: 'examples' }, ...l.examples.map(play)),
        hasVoice() ? null : el('p', { class: 'quiet' }, 'This device has no Japanese voice, so the examples cannot be heard.'),
        el('h3', {}, 'Check'), el('p', { class: 'ask' }, el('span', { lang: 'ja' }, l.check.words.map(word).join(' ')), ' ', el('span', { class: 'en' }, l.check.en)),
        options, result);
    }
    function render() {
      const list = el('ol', { class: 'lessons' }, ...LESSONS.map(l => el('li', {}, el('button', { type: 'button', 'data-lesson': l.id, 'aria-current': String(l.id === open?.id), onclick: () => { open = l; render(); if (matchMedia('(max-width: 700px)').matches) node.querySelector('.lesson')?.scrollIntoView({ block: 'start' }); } }, l.title))));
      node.replaceChildren(el('div', { class: 'grammar' }, list, open ? lesson(open) : el('p', { class: 'pick' }, 'Pick a lesson. They go in order, from how a sentence is put together to the polite endings.')));
    }
    return { render, key() {}, leave() { hush(); } };
  }

  const api = { LESSONS, BLANK, PARTICLES, GRAMMAR, EXTRA, CHECKED, text, romaji, mark, create };
  if (inNode) module.exports = api;
  else root.KanaGrammar = api;
})(typeof window !== 'undefined' ? window : globalThis);
