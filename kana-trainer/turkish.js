/* Turkish, for whoever chooses it with the button by the title: the same tabs, with Turkish syllables, words and conversations in place of the
   Japanese ones. It swaps window.Kana, KanaWords, KanaLetters and KanaTopics before the tabs start, so it loads after those
   and before speak.js. The site's speech and talk endpoints take lang=tr for it. No DOM except in draw, so node can test it. */
(function (root) {
  'use strict';
  const inNode = typeof module !== 'undefined' && module.exports;
  const K = inNode ? require('./kana.js') : root.Kana, W = inNode ? require('./words.js') : root.KanaWords;
  const lower = s => String(s).toLocaleLowerCase('tr');

  // ---------- how each letter is said ----------
  // The sound as an English reader would spell it, and a longer hint. ğ is not said: it makes the vowel before it long.
  const SOUNDS = {
    a: ['a', 'a, as in father'], e: ['e', 'e, as in bed'], ı: ['uh', 'uh, like the a in about'], i: ['ee', 'ee, as in see'],
    o: ['o', 'o, as in more'], ö: ['oe', 'oe, like the i in bird, with rounded lips'], u: ['oo', 'oo, as in food'], ü: ['ue', 'ue, ee with rounded lips'],
    c: ['j', 'j, as in jam'], ç: ['ch', 'ch, as in chair'], g: ['g', 'g, as in go'], ğ: ['ː', 'not said: the vowel before it is long'],
    h: ['h', 'h, always said'], j: ['zh', 'zh, like the s in measure'], r: ['r', 'r, a light tap'], ş: ['sh', 'sh, as in ship'],
    y: ['y', 'y, as in yes'], â: ['aa', 'a long a'], î: ['ee', 'a long ee'], û: ['oo', 'a long oo'],
  };
  const soundOf = c => SOUNDS[lower(c)]?.[0] ?? (/^[a-zçğıöşü]$/.test(lower(c)) ? lower(c) : '');

  // ---------- the chart ----------
  // Vowels, then each consonant with every vowel: ça çe çı çi ço çö çu çü. Spellings after the first are also accepted.
  const VOWELS = 'a e ı i o ö u ü'.split(' ');
  const SAID = { a: ['a'], e: ['e'], ı: ['uh'], i: ['ee', 'i'], o: ['o'], ö: ['oe', 'ur'], u: ['oo', 'u'], ü: ['ue', 'ew'] };
  const row = (group, c) => [group, VOWELS.map(v => c + v).join(' '), VOWELS.map(v => SAID[v].map(s => soundOf(c) + s).join('/')).join(' ')];
  // ğ starts no word, so it has no row; Speak and Talk show it.
  const ROWS = [row('vowels', ''), ...'cçjş'.split('').map(c => row('new', c)), ...'bdfghklmnprstvyz'.split('').map(c => row('english', c))];
  const GROUPS = [
    { id: 'vowels', name: 'Vowels', columns: VOWELS },
    { id: 'new', name: 'New sounds: c ç j ş', columns: VOWELS },
    { id: 'english', name: 'As in English', columns: VOWELS },
  ];
  // Letters easy to mix up: a syllable looks like the ones with either letter swapped for its look-alike.
  const LOOKS = ['cçj', 'sş', 'ıi', 'oö', 'uü'];
  function lookalikes(item, script, BY_ID) {
    const c = item.id.slice(0, -1), v = item.id.slice(-1), others = x => (LOOKS.find(g => g.includes(x)) || x).split('').filter(y => y !== x);
    return [...(c ? others(c).map(o => o + v) : []), ...others(v).map(o => c + o)].map(id => BY_ID.get(id)).filter(Boolean);
  }
  const LANGUAGE = {
    id: 'tr', name: 'Turkish', title: 'Türkçe', store: 'kana-trainer.tr.v1',
    unit: 'syllable', units: 'syllables', sound: 'sound',
    voice: /yelda/i, // the macOS Turkish voice
    voiceHelp: 'System Settings, Accessibility, Spoken Content, System voice, Manage Voices, Turkish',
  };
  const practice = K.build({ rows: ROWS, groups: GROUPS, scripts: { t: 'Turkish' }, kana: item => item.id, lookalikes, language: LANGUAGE });

  // ---------- words, for Speak ----------
  // One per line: the word, other ways speech recognition may write it, and the meaning.
  const TEXT = `
kedi||cat
köpek||dog
kuş||bird
balık||fish
inek||cow
su||water
çay||tea
kahve||coffee
ekmek||bread
peynir||cheese
yumurta||egg
elma||apple
muz||banana
portakal||orange
çilek||strawberry
tavuk||chicken
çorba||soup
şeker||sugar
tuz||salt
dağ||mountain
deniz||sea
yıldız||star
çiçek||flower
kar||snow
rüzgâr|rüzgar|wind
güneş||sun
ev||house
oda||room
pencere||window
kapı||door
masa||table
sandalye||chair
telefon||telephone
saat||clock, watch
çanta||bag
ayakkabı||shoes
şapka||hat
gözlük||glasses
şemsiye||umbrella
kitap||book
kalem||pen
araba||car
tren||train
bisiklet||bicycle
uçak||aeroplane
otobüs||bus
istasyon||station
yol||road
şehir||city
okul||school
öğretmen||teacher
öğrenci||student
arkadaş||friend
aile||family
anne||mother
baba||father
çocuk||child
isim||name
Türkiye||Turkey
Türkçe||the Turkish language
müzik||music
fotoğraf||photograph
mektup||letter
gazete||newspaper
hastane||hospital
banka||bank
sabah||morning
akşam||evening
gece||night
bugün||today
yarın||tomorrow
dün||yesterday
göz||eye
kulak||ear
kırmızı||red
mavi||blue
beyaz||white
siyah||black
sarı||yellow
yeşil||green
merhaba||hello
günaydın||good morning
teşekkürler||thank you
lütfen||please
evet||yes
hayır||no
güzel||beautiful, nice
büyük||big
küçük||small
yeni||new
sıcak||hot
soğuk||cold
lezzetli||tasty
bir|1|one
iki|2|two
üç|3|three
`;
  /** What counts is the letters, in lower case the Turkish way (I is ı, İ is i), with long vowels as short ones. */
  const letters = s => lower(String(s ?? '').normalize('NFC')).replace(/[âîû]/g, c => ({ â: 'a', î: 'i', û: 'u' })[c]).replace(/[^\p{L}\p{N}]/gu, '');
  const WORDS = TEXT.trim().split('\n').map(line => {
    const [id, written, meaning] = line.split('|');
    return { id, meaning, romaji: '', accepted: new Set([id, ...written.split(',').filter(Boolean)].map(letters)) };
  });
  const BY_ID = new Map(WORDS.map(w => [w.id, w]));
  // What the model makes up for silence: the subtitles and sign-offs of the videos it learned from. Tested in lower case,
  // the Turkish way, since /i does not take İ for i.
  const MADE_UP = /altyazı|izlediğiniz için|abone ol/, madeUp = t => MADE_UP.test(lower(t));
  /** The first thing heard. The model sometimes goes on with words from its hint, or repeats the hint's label. */
  function firstHeard(text) {
    const first = String(text ?? '').split(/[,.!?;:]/).map(t => t.trim()).find(Boolean) || '';
    return madeUp(first) || /^kelimeler\b/.test(lower(first)) ? '' : first;
  }
  const phraseHeard = text => { const t = String(text ?? '').trim(); return madeUp(t) || !/[\p{L}\p{N}]/u.test(t) ? '' : t.slice(0, 300); };
  function understood(word, heard) {
    const t = letters(heard);
    return word.accepted.has(t) || [...word.accepted].some(a => t === a + a);
  }
  /** The next word: ones not understood come up most, then new ones, and never one of the last few. */
  function pick(results, recent = [], rng = Math.random) {
    const list = WORDS.filter(w => !recent.includes(w.id));
    const weight = w => { const r = results[w.id]; return !r ? 3 : r.ok ? 1 : 6; };
    let at = rng() * list.reduce((t, w) => t + weight(w), 0);
    for (const w of list) { at -= weight(w); if (at < 0) return w; }
    return list.at(-1);
  }
  /** The hint for speech recognition: the word among others. */
  const hint = ids => `Kelimeler: ${ids.join(', ')}.`;
  const words = { WORDS, BY_ID, letters, firstHeard, phraseHeard, understood, validResult: W.validResult, record: W.record, pick, hint };

  // ---------- how each letter of a text is said ----------
  /** The text in pieces, each with its sound ('' for anything that is not a letter) and a hint. */
  const pieces = text => [...String(text)].map(c => ({ text: c, sound: soundOf(c), tip: SOUNDS[lower(c)]?.[1] ?? soundOf(c) }));
  function draw(text) {
    const all = document.createElement('span');
    all.lang = 'tr';
    all.append(...pieces(text).map(l => {
      if (!l.sound) return l.text;
      const s = document.createElement('span');
      s.className = 'sound'; s.dataset.sound = l.sound; s.dataset.tip = `${l.text} ${l.tip}`; s.textContent = l.text;
      return s;
    }));
    return all;
  }
  const lettersApi = { letters: pieces, draw };

  // ---------- situations, for Talk ----------
  // One line each: who (> is you), Turkish, English. There is no reading: Turkish is said as it is written.
  const read = text => text.trim().split('\n').map(l => {
    const [first, english] = l.split('|').map(s => s.trim()), me = first.startsWith('>');
    return { who: me ? 'me' : 'them', text: me ? first.slice(1).trim() : first, kana: '', english };
  });
  const topic = (id, name, who, scene, ideas, example) => {
    const lines = read(example), { text, kana, english } = lines[0];
    return { id, name, who, scene, opening: { text, kana, english, ideas: read(ideas).map(({ who: _, ...i }) => i) }, example: lines };
  };
  const TOPICS = [
    topic('cafe', 'At a café', 'Waiter', 'You are a waiter in a small café in Istanbul; the learner is a customer.', `
Bir çay, lütfen. | A tea, please.
Bir kahve ve bir su, lütfen. | A coffee and a water, please.
Ne tavsiye edersiniz? | What do you recommend?`, `
Hoş geldiniz! Ne alırsınız? | Welcome! What would you like?
> Bir Türk kahvesi, lütfen. | A Turkish coffee, please.
Şekerli mi, şekersiz mi? | With sugar or without?
> Orta şekerli, lütfen. | Medium sweet, please.
Başka bir şey ister misiniz? | Would you like anything else?
> Hayır, teşekkürler. Ne kadar? | No, thank you. How much is it?
Yüz lira. | It is a hundred lira.
> Buyurun. Teşekkür ederim. | Here you are. Thank you.`),
    topic('meeting', 'Meeting someone', 'Elif', 'You are Elif, a student who has just met the learner at a party.', `
Merhaba, benim adım Kiko. | Hello, my name is Kiko.
Memnun oldum. Ben Kiko. | Nice to meet you. I am Kiko.
Ben Kiko. Sen öğrenci misin? | I am Kiko. Are you a student?`, `
Merhaba, ben Elif. Senin adın ne? | Hello, I am Elif. What is your name?
> Merhaba, benim adım Kiko. Memnun oldum. | Hello, my name is Kiko. Nice to meet you.
Ben de memnun oldum. Nerelisin? | Nice to meet you too. Where are you from?
> Portekizliyim. | I am from Portugal.
Türkçen çok iyi! | Your Turkish is very good!
> Teşekkürler, ama daha çok öğrenmem lazım. Senin hobilerin neler? | Thanks, but I still have a lot to learn. What are your hobbies?
Müzik dinlemeyi seviyorum. | I like listening to music.
> Ben de müziği çok seviyorum. | I love music too.`),
    topic('shop', 'Buying clothes', 'Shop assistant', 'You are an assistant in a clothes shop; the learner is a customer.', `
Bir gömlek arıyorum. | I am looking for a shirt.
Mavi gömleğiniz var mı? | Do you have a blue shirt?
Sadece bakıyorum. | I am just looking.`, `
Hoş geldiniz. Ne arıyorsunuz? | Welcome. What are you looking for?
> Mavi gömleğiniz var mı? | Do you have a blue shirt?
Evet, buyurun. | Yes, here you are.
> Biraz küçük. Daha büyüğü var mı? | It is a little small. Do you have a bigger one?
Evet, var. Buyurun. | Yes, we do. Here you are.
> Güzel. Ne kadar? | Nice. How much is it?
Beş yüz lira. | It is five hundred lira.
> Tamam, bunu alıyorum. | All right, I will take this one.`),
    topic('way', 'Asking the way', 'Passer-by', 'You are a helpful passer-by near a station; the learner is a visitor who is lost.', `
İstasyon nerede? | Where is the station?
Yakında tuvalet var mı? | Is there a toilet nearby?
Otelime gitmek istiyorum. | I want to go to my hotel.`, `
Merhaba. Nereye gitmek istiyorsunuz? | Hello. Where do you want to go?
> Affedersiniz, istasyon nerede? | Excuse me, where is the station?
Düz gidin, sonra sağa dönün. | Go straight, then turn right.
> Uzak mı? | Is it far?
Hayır, yürüyerek beş dakika. | No, it is five minutes on foot.
> Pardon, bir daha söyler misiniz? | Sorry, could you say that again?
Yürüyerek beş dakika. | Five minutes on foot.
> Anladım. Çok teşekkür ederim. | I understand. Thank you very much.`),
    topic('chat', 'Just chatting', 'Friend', 'You are a friendly acquaintance of the learner, chatting about daily life, food, hobbies and plans.', `
Türkçe çalıştım. | I studied Turkish.
Arkadaşımla film izledim. | I watched a film with a friend.
Hiçbir şey yapmadım. | I did not do anything.`, `
Merhaba! Bugün ne yaptın? | Hi! What did you do today?
> Arkadaşımla öğle yemeği yedim. | I had lunch with a friend.
Ne güzel! Ne yediniz? | How nice! What did you eat?
> Lahmacun yedik. Çok lezzetliydi. | We ate lahmacun. It was very tasty.
Ben de lahmacunu çok severim. Yarın ne yapacaksın? | I love lahmacun too. What will you do tomorrow?
> Yarın çalışıyorum. Hafta sonu ne yapacaksın? | Tomorrow I am working. What will you do at the weekend?
Evde kitap okuyacağım. | I will read a book at home.
> Ne güzel! | How nice!`),
  ];
  const topics = { TOPICS, BY_ID: new Map(TOPICS.map(t => [t.id, t])) };

  const api = { practice, words, letters: lettersApi, topics, LANGUAGE };
  // ---------- which language ----------
  /** Japanese unless this browser was told Turkish. The choice is kept per device, and each language keeps its own progress. */
  const CHOICE = 'kana-trainer.language';
  const chosen = storage => { try { return storage?.getItem(CHOICE) === 'tr' ? 'tr' : 'ja'; } catch { return 'ja'; } };
  const choose = (storage, id) => { try { storage.setItem(CHOICE, id === 'tr' ? 'tr' : 'ja'); return true; } catch { return false; } };
  Object.assign(api, { CHOICE, chosen, choose });
  if (inNode) module.exports = api;
  else {
    root.Turkish = api;
    if (chosen(root.localStorage) === 'tr') Object.assign(root, { Kana: practice, KanaWords: words, KanaLetters: lettersApi, KanaTopics: topics });
  }
})(typeof window !== 'undefined' ? window : globalThis);
