/* Words, phrases and sentences in kana for the Words tab, and the rules for typing them in romaji. No DOM here, so node can
   test it. This is reading practice only: nothing here counts for the per-kana progress or the larp meter. */
(function (root) {
  'use strict';

  // One per line: w (word), p (phrase) or s (sentence), the kana, and the meaning. Sentences are spaced between words, as in
  // children's books, since they have no kanji to show where words begin.
  const TEXT = `
w|ともだち|friend
w|せんせい|teacher
w|がっこう|school
w|でんしゃ|train
w|じてんしゃ|bicycle
w|ひこうき|aeroplane
w|としょかん|library
w|びょういん|hospital
w|ぎんこう|bank
w|ゆうびんきょく|post office
w|えいがかん|cinema
w|たんじょうび|birthday
w|しゅくだい|homework
w|べんきょう|studying
w|りょこう|travel
w|しゃしん|photograph
w|おんがく|music
w|しんぶん|newspaper
w|てがみ|letter
w|くだもの|fruit
w|やさい|vegetables
w|ぎゅうにゅう|milk
w|みそしる|miso soup
w|あさごはん|breakfast
w|ばんごはん|dinner
w|おかあさん|mother
w|おとうさん|father
w|おにいさん|older brother
w|おねえさん|older sister
w|いもうと|younger sister
w|おとうと|younger brother
w|かいしゃ|company
w|でんわ|telephone
w|めがね|glasses
w|くつした|socks
w|たいふう|typhoon
w|ゆうがた|evening
w|きのう|yesterday
w|あした|tomorrow
w|らいしゅう|next week
w|ひらがな|hiragana
w|かたかな|katakana
w|にほんご|Japanese (the language)
w|むずかしい|difficult
w|おもしろい|interesting
w|つまらない|boring
w|あたらしい|new
w|うつくしい|beautiful
w|いそがしい|busy
w|はずかしい|embarrassed
w|きっさてん|café
w|きっぷ|ticket
w|ざっし|magazine
w|けっこん|marriage
w|いっしょに|together
w|ちょっと|a little
w|コーヒー|coffee
w|テレビ|television
w|カメラ|camera
w|レストラン|restaurant
w|ホテル|hotel
w|タクシー|taxi
w|アイスクリーム|ice cream
w|チョコレート|chocolate
w|コンピューター|computer
w|スマートフォン|smartphone
w|インターネット|internet
w|メール|email
w|ゲーム|game
w|サッカー|football
w|バスケットボール|basketball
w|テニス|tennis
w|ピアノ|piano
w|ギター|guitar
w|バイオリン|violin
w|ハンバーガー|hamburger
w|サンドイッチ|sandwich
w|スパゲッティ|spaghetti
w|ジュース|juice
w|ビール|beer
w|パーティー|party
w|プレゼント|present
w|デパート|department store
w|スーパー|supermarket
w|コンビニ|convenience store
w|エレベーター|lift
w|アパート|flat, apartment
w|ベッド|bed
w|シャワー|shower
w|トイレ|toilet
w|カレンダー|calendar
w|ボールペン|ballpoint pen
w|アメリカ|America
w|イギリス|Britain
w|フランス|France
w|ドイツ|Germany
w|オーストラリア|Australia
w|ニュース|news
w|ラーメン|ramen
w|カレーライス|curry and rice
w|フォーク|fork
w|ティッシュ|tissue
w|ウェブサイト|website
w|ファッション|fashion
p|おはよう ございます|good morning
p|こんにちは|hello
p|こんばんは|good evening
p|おやすみなさい|good night
p|ありがとう ございます|thank you very much
p|どういたしまして|you're welcome
p|すみません|excuse me
p|ごめんなさい|I'm sorry
p|いただきます|said before eating
p|ごちそうさまでした|said after eating
p|いってきます|I'm off (leaving home)
p|いってらっしゃい|see you later (to someone leaving)
p|ただいま|I'm home
p|おかえりなさい|welcome home
p|はじめまして|nice to meet you
p|よろしく おねがいします|pleased to meet you (please treat me well)
p|おげんきですか|how are you?
p|げんきです|I'm fine
p|おめでとう ございます|congratulations
p|おつかれさまでした|thanks for your hard work
p|じゃあ また あした|see you tomorrow
p|わかりました|understood
p|わかりません|I don't understand
p|ちょっと まって ください|please wait a moment
p|もう いちど おねがいします|once more, please
p|だいじょうぶです|it's all right
p|きを つけて|take care
p|おだいじに|get well soon
p|いくらですか|how much is it?
p|トイレは どこですか|where is the toilet?
p|えいごが はなせますか|can you speak English?
s|わたしは がくせいです|I am a student
s|これは なんですか|what is this?
s|それは わたしの ほんです|that is my book
s|きょうは いい てんきですね|nice weather today, isn't it?
s|あしたは あめが ふります|it will rain tomorrow
s|まいあさ コーヒーを のみます|I drink coffee every morning
s|えきは どこですか|where is the station?
s|にほんごを べんきょうして います|I am studying Japanese
s|ねこが すきです|I like cats
s|としょかんで ほんを よみます|I read books at the library
s|でんしゃで がっこうへ いきます|I go to school by train
s|ともだちと えいがを みました|I watched a film with a friend
s|きのう すしを たべました|I ate sushi yesterday
s|にちようびに なにを しますか|what will you do on Sunday?
s|この ケーキは とても おいしいです|this cake is very tasty
s|いま なんじですか|what time is it now?
s|わたしの なまえは たなかです|my name is Tanaka
s|どこから きましたか|where are you from?
s|イギリスから きました|I came from Britain
s|スーパーで パンを かいました|I bought bread at the supermarket
s|しゅうまつに テニスを します|I play tennis at the weekend
s|へやが ちょっと さむいです|the room is a little cold
s|みずを ください|water, please
s|ゆっくり はなして ください|please speak slowly
s|ここで しゃしんを とっても いいですか|may I take photos here?
s|らいねん にほんへ いきたいです|I want to go to Japan next year
s|あの ひとは だれですか|who is that person?
s|テレビを みながら ごはんを たべます|I eat while watching TV
s|かぞくは よにんです|there are four people in my family
s|メールを おくりました|I sent an email
s|あたまが いたいです|I have a headache
s|バスは なんじに きますか|what time does the bus come?
`;
  const KINDS = { w: 'Words', p: 'Phrases', s: 'Sentences' };
  const SCRIPTS = { h: 'Hiragana', k: 'Katakana', both: 'Both' };

  // ---------- romaji ----------
  // Each kana sound with its spellings: Hepburn first, then Kunrei and Nihon-shiki, and the sounds loanwords need.
  const SYLLABLES = `あa いi うu えe おo かka きki くku けke こko さsa しshi/si すsu せse そso たta ちchi/ti つtsu/tu てte とto
    なna にni ぬnu ねne のno はha ひhi ふfu/hu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro
    わwa をwo/o がga ぎgi ぐgu げge ごgo ざza じji/zi ずzu ぜze ぞzo だda ぢji/di/zi づzu/du でde どdo
    ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo きゃkya きゅkyu きょkyo しゃsha/sya しゅshu/syu しょsho/syo
    ちゃcha/tya/cya ちゅchu/tyu/cyu ちょcho/tyo/cyo にゃnya にゅnyu にょnyo ひゃhya ひゅhyu ひょhyo みゃmya みゅmyu みょmyo
    りゃrya りゅryu りょryo ぎゃgya ぎゅgyu ぎょgyo じゃja/zya/jya じゅju/zyu/jyu じょjo/zyo/jyo びゃbya びゅbyu びょbyo ぴゃpya ぴゅpyu ぴょpyo
    ふぁfa ふぃfi ふぇfe ふぉfo てぃti でぃdi でゅdyu うぃwi うぇwe うぉwo しぇshe/sye じぇje/zye ちぇche/tye ゔvu`
    .trim().split(/\s+/).map(s => s.match(/^([ぁ-ゖ]+)(.+)$/).slice(1));
  const SPELL = new Map(SYLLABLES.map(([k, r]) => [k, r.split('/')]));
  const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const isKana = c => /[ぁ-ゖァ-ヶー]/.test(c);

  /**
   * The text in pieces, each a kana sound with the ways to type it ({ text, ways }), or a space or mark ({ text, ways: null }).
   * っ doubles the next letter, ー repeats the vowel before it (or is typed -), ん is n or nn, and は and へ at the end of a word
   * are also wa and e, as they are said when they mark it. を is o or wo.
   */
  function pieces(text) {
    const out = [];
    const chars = [...text];
    for (let i = 0; i < chars.length;) {
      const c = chars[i];
      if (!isKana(c)) { out.push({ text: c, ways: null }); i++; continue; }
      if (c === 'ー') {
        const before = out.at(-1)?.ways?.[0] || '', vowel = before.match(/[aiueo](?!.*[aiueo])/)?.[0];
        out.push({ text: c, ways: vowel ? [vowel, '-'] : ['-'] });
        i++; continue;
      }
      let double = '';
      if (toHira(c) === 'っ') { double = c; i++; }
      const two = chars.slice(i, i + 2).join(''), pair = SPELL.get(toHira(two)), n = pair ? 2 : 1;
      const own = chars.slice(i, i + n).join(''), h = toHira(own);
      let ways = pair || SPELL.get(h);
      if (h === 'ん') ways = ['n', 'nn'];
      if (!ways) throw new Error(`No romaji for ${own} in ${text}`);
      const end = i + n >= chars.length || !isKana(chars[i + n]);
      if (end && (h === 'は' || h === 'へ') && i > 0 && isKana(chars[i - 1])) ways = h === 'は' ? ['ha', 'wa'] : ['he', 'e'];
      if (double) ways = ways.flatMap(w => (w.startsWith('ch') ? ['t' + w, 'c' + w] : [w[0] + w]));
      out.push({ text: double + own, ways });
      i += n;
    }
    return out;
  }
  /** What typing is compared: lower case letters and -. Spaces and marks are not typed. */
  const clean = text => text.toLowerCase().replace(/[^a-z-]/g, '');

  /**
   * How far the typed text gets: state 'right' (all of it typed), 'partial' (on the way) or 'wrong', and done, the number
   * of pieces fully typed along the best way through.
   */
  function progress(parts, typed) {
    const t = clean(typed), sounds = parts.map((p, i) => [p, i]).filter(([p]) => p.ways);
    const memo = new Map();
    // Best result from sound s with t[at..] still to match: { state, done } where done counts sounds.
    function go(s, at) {
      const k = `${s} ${at}`;
      if (memo.has(k)) return memo.get(k);
      let best;
      if (at === t.length) best = { state: s === sounds.length ? 'right' : 'partial', done: s };
      else if (s === sounds.length) best = { state: 'wrong', done: s };
      else {
        best = { state: 'wrong', done: s };
        const rank = r => ({ right: 2, partial: 1, wrong: 0 }[r.state] * 1000 + r.done);
        for (const w of sounds[s][0].ways) {
          let r;
          if (t.startsWith(w, at)) r = go(s + 1, at + w.length);
          else if (w.startsWith(t.slice(at))) r = { state: 'partial', done: s };
          else continue;
          if (rank(r) > rank(best)) best = r;
        }
      }
      memo.set(k, best);
      return best;
    }
    const r = go(0, 0);
    // done in pieces, counting the spaces and marks after the last sound typed.
    const last = r.done ? sounds[r.done - 1][1] + 1 : 0;
    let done = last;
    if (r.done) while (done < parts.length && !parts[done].ways) done++;
    return { state: r.state, done: r.state === 'right' ? parts.length : done };
  }
  /** The usual romaji, for showing: Hepburn, with words spaced as the kana are. */
  const romaji = parts => parts.map(p => (p.ways ? (/[はへをヲ]$/.test(p.text) ? p.ways.at(-1) : p.ways[0]) : p.text === ' ' ? ' ' : '')).join('');
  const kanaCount = text => [...text].filter(isKana).length;

  // ---------- the list ----------
  const ITEMS = TEXT.trim().split('\n').map((line, n) => {
    const [kind, text, meaning] = line.split('|');
    const script = /[ァ-ヶ]/.test(text) ? (/[ぁ-ゖ]/.test(text) ? 'mixed' : 'k') : 'h';
    const parts = pieces(text);
    return { id: text, n, kind, text, meaning, script, parts, romaji: romaji(parts), kana: kanaCount(text) };
  });
  const BY_ID = new Map(ITEMS.map(i => [i.id, i]));
  /** Hiragana alone, anything with katakana in it, or both. */
  const fits = (item, script) => script === 'both' || (script === 'h' ? item.script === 'h' : item.script !== 'h');
  const choose = (script, kinds) => ITEMS.filter(i => kinds.includes(i.kind) && fits(i, script));

  function shuffle(rng, list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  /** A session: n items, those not seen lately first. */
  function deal(list, n, recent = [], rng = Math.random) {
    const fresh = shuffle(rng, list.filter(i => !recent.includes(i.id))), old = shuffle(rng, list.filter(i => recent.includes(i.id)));
    return [...fresh, ...old].slice(0, n);
  }
  /** Four meanings to choose from: the item's and three others, of the same kind first. The answer's place is uniform. */
  function meanings(item, rng = Math.random) {
    const others = [...shuffle(rng, ITEMS.filter(i => i.kind === item.kind)), ...shuffle(rng, ITEMS)];
    const out = [];
    for (const o of others) {
      if (out.length === 3) break;
      if (o.meaning !== item.meaning && !out.some(x => x.meaning === o.meaning)) out.push(o);
    }
    out.splice(Math.floor(rng() * 4), 0, item);
    return out;
  }
  /** One session, as kept: kana per minute and the share of letters right first time. */
  function result(log) {
    const typed = log.filter(l => !l.helped);
    const kana = typed.reduce((t, l) => t + l.kana, 0), ms = typed.reduce((t, l) => t + l.ms, 0);
    const letters = log.reduce((t, l) => t + l.letters, 0), mistakes = log.reduce((t, l) => t + l.mistakes, 0);
    return {
      n: log.length,
      kpm: ms ? Math.round(kana / (ms / 60000)) : 0,
      accuracy: letters + mistakes ? letters / (letters + mistakes) : 1,
      meanings: log.filter(l => l.meaningRight).length,
    };
  }
  const validRun = r => r && typeof r === 'object' && ['at', 'kpm', 'accuracy', 'n'].every(k => typeof r[k] === 'number' && Number.isFinite(r[k]) && r[k] >= 0);

  const api = { ITEMS, BY_ID, KINDS, SCRIPTS, pieces, clean, progress, romaji, kanaCount, fits, choose, shuffle, deal, meanings, result, validRun };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KanaPhrases = api;
})(typeof window !== 'undefined' ? window : globalThis);
