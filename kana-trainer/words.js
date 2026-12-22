/* Words for the Speak tab, and the rules for judging what was heard. No DOM here, so node can test it. */
(function (root) {
  'use strict';
  const K = typeof module !== 'undefined' && module.exports ? require('./kana.js') : root.Kana;

  // One word per line: kana, how speech recognition may write it (it prefers kanji), and the meaning.
  // Words that were misheard even from the Mac's own Japanese voice (つき as 好き, てんき as 電気) are left out.
  // Checked against JMdict (through jisho.org): the reading, the spellings, and in common use. Readings shared with another
  // common word (いし 医師, くも 蜘蛛, はる 貼る, ふく 吹く, かめ 瓶, しま 縞, さる 去る) were left out: speech recognition may write the other.
  const TEXT = `
さかな|魚|fish
ねこ|猫|cat
いぬ|犬|dog
とり|鳥|bird
うま|馬|horse
うさぎ|兎|rabbit
くま|熊|bear
みず|水|water
おちゃ|お茶|tea
ごはん|ご飯,御飯|rice, a meal
たまご|卵,玉子|egg
やさい|野菜|vegetables
くだもの|果物|fruit
りんご|林檎|apple
みかん|蜜柑|mandarin orange
いちご|苺|strawberry
にく|肉|meat
すし|寿司,鮨|sushi
さとう|砂糖,佐藤|sugar
しお|塩|salt
やま|山|mountain
かわ|川,河,皮,革|river
うみ|海|sea
そら|空|sky
ほし|星|star
はな|花,鼻|flower
ゆき|雪|snow
かぜ|風,風邪|wind
いえ|家|house
へや|部屋|room
まど|窓|window
つくえ|机|desk
いす|椅子|chair
でんわ|電話|telephone
とけい|時計|clock, watch
かばん|鞄|bag
くつ|靴|shoes
ぼうし|帽子,防止|hat
めがね|眼鏡,メガネ|glasses
かさ|傘|umbrella
ほん|本|book
えんぴつ|鉛筆|pencil
かみ|紙,髪,神|paper, hair
くるま|車|car
でんしゃ|電車|train
じてんしゃ|自転車|bicycle
ひこうき|飛行機|aeroplane
えき|駅|station
みち|道,未知|road
まち|町,街,待ち|town
がっこう|学校|school
せんせい|先生|teacher
がくせい|学生|student
ともだち|友達,友だち|friend
かぞく|家族|family
おかあさん|お母さん|mother
おとうさん|お父さん|father
こども|子供,子ども|child
なまえ|名前|name
にほん|日本,2本,二本|Japan
にほんご|日本語|Japanese language
りょこう|旅行|travel
おんがく|音楽|music
えいが|映画|film
しゃしん|写真|photograph
てがみ|手紙|letter
しんぶん|新聞|newspaper
びょういん|病院|hospital
ぎんこう|銀行|bank
あさ|朝|morning
よる|夜|night
きょう|今日|today
あした|明日|tomorrow
きのう|昨日|yesterday
あたま|頭|head
くち|口|mouth
みみ|耳|ear
あし|足,脚|foot, leg
あお|青|blue
あか|赤|red
しろ|白,城|white
くろ|黒|black
きっぷ|切符|ticket
ざっし|雑誌|magazine
きって|切手,切って|postage stamp
あめ|雨,飴|rain, sweets
おはよう|お早う|good morning
こんにちは|今日は,こんにちわ|hello
こんばんは|今晩は,こんばんわ|good evening
ありがとう|有難う|thank you
すみません|済みません|excuse me
おいしい|美味しい|tasty
たのしい|楽しい|fun
おおきい|大きい|big
ちいさい|小さい|small
あたらしい|新しい|new
げんき|元気|well, lively
カメラ||camera
コーヒー||coffee
テレビ||television
パン||bread
ホテル||hotel
レストラン||restaurant
タクシー||taxi
バス||bus
ケーキ||cake
チョコレート||chocolate
ピアノ||piano
ギター||guitar
トマト||tomato
バナナ||banana
サッカー||football
ニュース||news
ジュース||juice
シャツ||shirt
ドア||door
アイスクリーム||ice cream
コンピューター|コンピュータ|computer
うし|牛|cow
ぶた|豚|pig
ぎゅうにゅう|牛乳|milk
みそしる|味噌汁|miso soup
そば|蕎麦|soba noodles
うどん|饂飩|udon noodles
おかし|お菓子|sweets
あさごはん|朝ご飯|breakfast
ひるごはん|昼ご飯|lunch
ばんごはん|晩ご飯|dinner
もり|森|forest
こうえん|公園|park
としょかん|図書館|library
みせ|店|shop
くうこう|空港|airport
だいがく|大学|university
かいしゃ|会社|company
ゆうびんきょく|郵便局|post office
おにいさん|お兄さん|older brother
おねえさん|お姉さん|older sister
おとうと|弟|younger brother
いもうと|妹|younger sister
おばあさん|お祖母さん,お婆さん|grandmother
おじいさん|お祖父さん,お爺さん|grandfather
いしゃ|医者|doctor
かぎ|鍵|key
さいふ|財布|wallet
しゅくだい|宿題|homework
なつ|夏|summer
ふゆ|冬|winter
まいにち|毎日|every day
いま|今|now
あつい|暑い,熱い|hot
さむい|寒い|cold
たかい|高い|tall, expensive
やすい|安い|cheap
はやい|早い,速い|early, fast
おもしろい|面白い|interesting, funny
かわいい|可愛い|cute
むずかしい|難しい|difficult
たべる|食べる|to eat
のむ|飲む|to drink
いく|行く|to go
みる|見る,観る|to see
よむ|読む|to read
かく|書く,描く|to write
はなす|話す|to speak
ねる|寝る|to sleep
あるく|歩く|to walk
はしる|走る|to run
およぐ|泳ぐ|to swim
いただきます|頂きます|said before eating
ごちそうさま|ご馳走様|thanks for the meal
おやすみなさい|お休みなさい|good night
さようなら|左様なら|goodbye
はじめまして|初めまして|nice to meet you
おねがいします|お願いします|please
いってきます|行って来ます|I'm off (said leaving home)
ただいま|只今|I'm home
おかえりなさい|お帰りなさい|welcome home
だいじょうぶ|大丈夫|all right
ラーメン|拉麺|ramen
ゲーム||game
メール||email
ペン||pen
ノート||notebook
ビール||beer
`;
  /** What counts is the letters: no spaces or punctuation, and katakana the same as hiragana. */
  const letters = s => K.toHira(String(s).normalize('NFKC').toLowerCase()).replace(/[^\p{L}\p{N}ー]/gu, '');

  /** Romaji as it is spelled in kana: っ doubles the next letter and ー repeats the vowel. */
  function romaji(kana) {
    const s = K.toHira(kana);
    let out = '', double = false;
    for (let i = 0; i < s.length;) {
      if (s[i] === 'っ') { double = true; i++; continue; }
      if (s[i] === 'ー') { out += out.at(-1); i++; continue; }
      const item = K.BY_ID.get(s.slice(i, i + 2)) || K.BY_ID.get(s[i]);
      if (!item) return null;
      out += (double ? (item.romaji.startsWith('ch') ? 't' : item.romaji[0]) : '') + item.romaji;
      double = false; i += item.id.length;
    }
    return out;
  }
  const WORDS = TEXT.trim().split('\n').map(line => {
    const [id, written, meaning] = line.split('|');
    return { id, meaning, romaji: { こんにちは: 'konnichiwa', こんばんは: 'konbanwa' }[id] || romaji(id), accepted: new Set([id, ...written.split(',').filter(Boolean)].map(letters)) };
  });
  const BY_ID = new Map(WORDS.map(w => [w.id, w]));

  /** The first thing heard. The model sometimes goes on with other words from its hint, and makes up
   *  thanks for watching or repeats the hint's label (単語); those count as nothing heard. */
  function firstHeard(text) {
    const first = String(text ?? '').split(/[、。,.!?！？]/).map(t => t.trim()).find(Boolean) || '';
    return /ご視聴|次回予告|^単語/.test(first) ? '' : first;
  }
  /** A whole phrase, or nothing if it is what the model makes up for silence. */
  const phraseHeard = text => { const t = String(text ?? '').trim(); return /ご(視|清)聴ありがとう|次回予告/.test(t) || !/[\p{L}\p{N}]/u.test(t) ? '' : t.slice(0, 300); };
  /** Whether the word is what was heard. Saying it twice is fine. */
  function understood(word, heard) {
    const t = letters(heard);
    return word.accepted.has(t) || [...word.accepted].some(a => t === a + a);
  }

  // A word keeps { said, right, last, ok }: how often it was judged and understood, when, and whether the last time was.
  const validResult = r => !!r && [r.said, r.right, r.last].every(n => Number.isFinite(n) && n >= 0) && r.right <= r.said && typeof r.ok === 'boolean';
  function record(results, id, ok, now = Date.now()) {
    const r = (results[id] ||= { said: 0, right: 0, last: 0, ok });
    r.said++; if (ok) r.right++;
    r.last = now; r.ok = ok;
    return r;
  }
  /** The next word: ones not understood come up most, then new ones, and never one of the last few. */
  function pick(results, recent = [], rng = Math.random) {
    const list = WORDS.filter(w => !recent.includes(w.id));
    const weight = w => { const r = results[w.id]; return !r ? 3 : r.ok ? 1 : 6; };
    let at = rng() * list.reduce((t, w) => t + weight(w), 0);
    for (const w of list) { at -= weight(w); if (at < 0) return w; }
    return list.at(-1);
  }

  const api = { WORDS, BY_ID, letters, romaji, firstHeard, phraseHeard, understood, validResult, record, pick };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KanaWords = api;
})(typeof window !== 'undefined' ? window : globalThis);
