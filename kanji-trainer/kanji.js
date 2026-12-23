/* The kanji and the practice rules. No DOM here, so node can test it. */
(function (root) {
  'use strict';

  // ---------- the kanji ----------
  // JLPT N5 and N4. JLPT has published no list since 2010; these follow the lists in common use.
  // "# group Row name" starts a row. Then one kanji per line:
  //   kanji | meanings, comma separated | on readings (katakana) | kun readings (hiragana, okurigana after a dot; - for none) | word: written, kana, English
  const TEXT = `
# n5 Numbers
一|one|イチ イツ|ひと.つ|一つ ひとつ one thing
二|two|ニ|ふた.つ|二つ ふたつ two things
三|three|サン|みっ.つ|三つ みっつ three things
四|four|シ|よん よっ.つ|四つ よっつ four things
五|five|ゴ|いつ.つ|五つ いつつ five things
六|six|ロク|むっ.つ|六つ むっつ six things
七|seven|シチ|なな なな.つ|七つ ななつ seven things
八|eight|ハチ|やっ.つ|八つ やっつ eight things
九|nine|キュウ ク|ここの.つ|九つ ここのつ nine things
十|ten|ジュウ|とお|十日 とおか the tenth day
# n5 Money and time
百|hundred, a hundred|ヒャク|-|三百 さんびゃく three hundred
千|thousand, a thousand|セン|ち|千円 せんえん a thousand yen
万|ten thousand|マン バン|-|一万 いちまん ten thousand
円|yen, circle, round|エン|まる.い|百円 ひゃくえん a hundred yen
年|year|ネン|とし|来年 らいねん next year
時|time, hour, o'clock|ジ|とき|時計 とけい clock
分|minute, part, divide, understand|ブン フン|わ.かる わ.ける|五分 ごふん five minutes
半|half|ハン|なか.ば|半分 はんぶん half
午|noon|ゴ|-|午後 ごご afternoon
週|week|シュウ|-|毎週 まいしゅう every week
# n5 Days
日|day, sun|ニチ ジツ|ひ か|毎日 まいにち every day
月|month, moon|ゲツ ガツ|つき|月曜日 げつようび Monday
火|fire|カ|ひ|火曜日 かようび Tuesday
水|water|スイ|みず|水 みず water
木|tree, wood|モク ボク|き|木 き tree
金|gold, money, metal|キン コン|かね|お金 おかね money
土|earth, soil, ground|ド ト|つち|土曜日 どようび Saturday
今|now|コン|いま|今 いま now
毎|every, each|マイ|-|毎朝 まいあさ every morning
先|previous, ahead, before, tip|セン|さき|先生 せんせい teacher
# n5 People
人|person, people|ジン ニン|ひと|人 ひと person
子|child|シ ス|こ|子ども こども child
女|woman, female|ジョ ニョ|おんな|女の人 おんなのひと woman
男|man, male|ダン ナン|おとこ|男の子 おとこのこ boy
父|father|フ|ちち|お父さん おとうさん father
母|mother|ボ|はは|お母さん おかあさん mother
友|friend|ユウ|とも|友だち ともだち friend
名|name|メイ ミョウ|な|名前 なまえ name
生|life, birth, raw, live|セイ ショウ|い.きる う.まれる なま|学生 がくせい student
# n5 Where
上|up, above, top|ジョウ|うえ あ.がる あ.げる|上 うえ above
下|down, below, under|カ ゲ|した さ.がる さ.げる|下 した below
中|middle, inside, in|チュウ|なか|中 なか inside
外|outside|ガイ ゲ|そと ほか|外 そと outside
右|right|ウ ユウ|みぎ|右 みぎ right
左|left|サ|ひだり|左 ひだり left
前|before, front|ゼン|まえ|前 まえ front
後|after, behind, later|ゴ コウ|あと うし.ろ|後ろ うしろ behind
間|interval, between, space|カン ケン|あいだ ま|時間 じかん time
# n5 Compass and body
東|east|トウ|ひがし|東京 とうきょう Tokyo
西|west|セイ サイ|にし|西 にし west
南|south|ナン|みなみ|南 みなみ south
北|north|ホク|きた|北 きた north
目|eye|モク|め|目 め eye
口|mouth|コウ ク|くち|口 くち mouth
耳|ear|ジ|みみ|耳 みみ ear
手|hand|シュ|て|手 て hand
足|foot, leg, enough|ソク|あし た.りる|足 あし foot
# n5 Describing
大|big, large|ダイ タイ|おお.きい|大学 だいがく university
小|small, little|ショウ|ちい.さい こ|小さい ちいさい small
少|few, a little|ショウ|すく.ない すこ.し|少し すこし a little
多|many, much, lots|タ|おお.い|多い おおい many
長|long, leader, chief|チョウ|なが.い|長い ながい long
高|high, tall, expensive|コウ|たか.い|高い たかい expensive, tall
安|cheap, safe, peaceful|アン|やす.い|安い やすい cheap
新|new|シン|あたら.しい|新しい あたらしい new
古|old|コ|ふる.い|古い ふるい old
白|white|ハク|しろ しろ.い|白い しろい white
# n5 Nature
山|mountain|サン|やま|山 やま mountain
川|river|セン|かわ|川 かわ river
天|heaven, sky|テン|-|天気 てんき weather
気|spirit, energy, mind, air|キ ケ|-|元気 げんき healthy, well
雨|rain|ウ|あめ|雨 あめ rain
空|sky, empty|クウ|そら から|空 そら sky
花|flower|カ|はな|花 はな flower
魚|fish|ギョ|さかな うお|魚 さかな fish
# n5 Town
国|country|コク|くに|外国 がいこく foreign country
学|study, learning|ガク|まな.ぶ|学校 がっこう school
校|school|コウ|-|学校 がっこう school
会|meet, meeting, society|カイ エ|あ.う|会社 かいしゃ company
社|company, shrine, society|シャ|やしろ|会社 かいしゃ company
店|shop, store|テン|みせ|店 みせ shop
駅|station|エキ|-|駅 えき station
道|road, way, street, path|ドウ|みち|道 みち road
電|electricity|デン|-|電車 でんしゃ train
車|car, vehicle|シャ|くるま|車 くるま car
# n5 Doing
行|go|コウ ギョウ|い.く おこな.う|行く いく to go
来|come|ライ|く.る|来る くる to come
出|exit, go out, leave|シュツ|で.る だ.す|出口 でぐち exit
入|enter, put in|ニュウ|はい.る い.れる|入る はいる to enter
見|see, look, watch|ケン|み.る|見る みる to see
聞|hear, listen, ask|ブン モン|き.く|聞く きく to hear
読|read|ドク|よ.む|読む よむ to read
書|write|ショ|か.く|書く かく to write
話|talk, speak, story|ワ|はな.す はなし|話す はなす to speak
言|say, word|ゲン ゴン|い.う こと|言う いう to say
# n5 Everyday
語|language, word|ゴ|かた.る|日本語 にほんご Japanese
食|eat, food|ショク|た.べる|食べる たべる to eat
飲|drink|イン|の.む|飲む のむ to drink
買|buy|バイ|か.う|買う かう to buy
休|rest|キュウ|やす.む|休み やすみ holiday, rest
立|stand|リツ|た.つ|立つ たつ to stand
本|book, origin, true|ホン|もと|本 ほん book
何|what|カ|なに なん|何 なに what
# n4 Family
兄|older brother|ケイ キョウ|あに|兄 あに older brother
弟|younger brother|ダイ テイ デ|おとうと|弟 おとうと younger brother
姉|older sister|シ|あね|姉 あね older sister
妹|younger sister|マイ|いもうと|妹 いもうと younger sister
親|parent, intimate|シン|おや した.しい|親 おや parent
族|family, tribe|ゾク|-|家族 かぞく family
家|house, home, family|カ ケ|いえ うち|家 いえ house
私|I, me, private|シ|わたし わたくし|私 わたし I
自|self, oneself|ジ シ|みずか.ら|自分 じぶん oneself
# n4 Seasons and times
春|spring|シュン|はる|春 はる spring
夏|summer|カ|なつ|夏 なつ summer
秋|autumn, fall|シュウ|あき|秋 あき autumn
冬|winter|トウ|ふゆ|冬 ふゆ winter
朝|morning|チョウ|あさ|朝 あさ morning
昼|noon, daytime|チュウ|ひる|昼ご飯 ひるごはん lunch
夜|night, evening|ヤ|よる よ|夜 よる night
夕|evening|セキ|ゆう|夕方 ゆうがた evening
早|early, fast, quick|ソウ|はや.い|早い はやい early
曜|weekday|ヨウ|-|日曜日 にちようび Sunday
# n4 Colours and looks
赤|red|セキ|あか あか.い|赤い あかい red
青|blue, green|セイ|あお あお.い|青い あおい blue
黒|black|コク|くろ くろ.い|黒い くろい black
色|colour, color|ショク シキ|いろ|色 いろ colour
明|bright, light, clear|メイ ミョウ|あか.るい あ.ける|明るい あかるい bright
真|true, real|シン|ま|真ん中 まんなか the very middle
強|strong|キョウ ゴウ|つよ.い|強い つよい strong
悪|bad, evil|アク オ|わる.い|悪い わるい bad
重|heavy, important|ジュウ チョウ|おも.い かさ.ねる|重い おもい heavy
広|wide, broad, spacious|コウ|ひろ.い|広い ひろい wide
# n4 Food and animals
肉|meat|ニク|-|肉 にく meat
茶|tea|チャ サ|-|お茶 おちゃ tea
飯|meal, cooked rice|ハン|めし|ご飯 ごはん rice, a meal
牛|cow, cattle|ギュウ|うし|牛 うし cow
鳥|bird|チョウ|とり|鳥 とり bird
犬|dog|ケン|いぬ|犬 いぬ dog
料|fee, materials|リョウ|-|料理 りょうり cooking
味|taste, flavour, flavor|ミ|あじ あじ.わう|味 あじ taste
# n4 Buildings
町|town, block|チョウ|まち|町 まち town
京|capital|キョウ ケイ|-|東京 とうきょう Tokyo
院|institution, temple|イン|-|病院 びょういん hospital
医|doctor, medicine|イ|-|医者 いしゃ doctor
館|building, hall|カン|やかた|図書館 としょかん library
屋|roof, shop, house|オク|や|部屋 へや room
室|room|シツ|むろ|教室 きょうしつ classroom
堂|hall|ドウ|-|食堂 しょくどう cafeteria
銀|silver|ギン|-|銀行 ぎんこう bank
台|stand, platform|ダイ タイ|-|台所 だいどころ kitchen
# n4 The world
地|ground, earth|チ ジ|-|地図 ちず map
世|world, generation|セ セイ|よ|世界 せかい world
界|world, boundary|カイ|-|世界 せかい world
海|sea, ocean|カイ|うみ|海 うみ sea
野|field, plain|ヤ|の|野菜 やさい vegetables
田|rice field, field|デン|た|田んぼ たんぼ rice field
風|wind, style|フウ フ|かぜ|風 かぜ wind
図|map, drawing, plan|ズ ト|はか.る|地図 ちず map
場|place|ジョウ|ば|場所 ばしょ place
方|direction, way, person|ホウ|かた|方 かた person (polite)
# n4 Going places
歩|walk|ホ ブ|ある.く|歩く あるく to walk
走|run|ソウ|はし.る|走る はしる to run
起|get up, wake up|キ|お.きる お.こす|起きる おきる to get up
着|arrive, wear|チャク|き.る つ.く|着る きる to wear
帰|return, go home|キ|かえ.る|帰る かえる to go home
送|send|ソウ|おく.る|送る おくる to send
運|carry, luck|ウン|はこ.ぶ|運ぶ はこぶ to carry
動|move|ドウ|うご.く|動く うごく to move
転|turn, roll|テン|ころ.ぶ|自転車 じてんしゃ bicycle
通|pass through, commute|ツウ|とお.る かよ.う|通る とおる to pass
# n4 Starting and stopping
近|near, close|キン|ちか.い|近い ちかい near
急|hurry, sudden|キュウ|いそ.ぐ|急ぐ いそぐ to hurry
止|stop|シ|と.まる と.める|止まる とまる to stop
旅|travel, trip|リョ|たび|旅行 りょこう travel
去|leave, past|キョ コ|さ.る|去年 きょねん last year
開|open|カイ|あ.ける ひら.く|開ける あける to open
発|departure, emit|ハツ ホツ|-|出発 しゅっぱつ departure
始|begin, start|シ|はじ.める はじ.まる|始める はじめる to begin
終|end, finish|シュウ|お.わる お.える|終わる おわる to end
切|cut|セツ サイ|き.る|切る きる to cut
# n4 School
教|teach|キョウ|おし.える|教える おしえる to teach
習|learn|シュウ|なら.う|習う ならう to learn
勉|effort, endeavour|ベン|-|勉強 べんきょう study
研|polish, study|ケン|と.ぐ|研究 けんきゅう research
究|research|キュウ|きわ.める|研究 けんきゅう research
試|test, try|シ|ため.す|試験 しけん exam
験|test, effect|ケン|-|試験 しけん exam
題|topic, subject, title|ダイ|-|問題 もんだい problem
問|question, problem|モン|と.う|問題 もんだい problem
答|answer|トウ|こた.える こた.え|答え こたえ answer
# n4 Words and pictures
質|quality, question|シツ|-|質問 しつもん question
文|writing, sentence|ブン モン|ふみ|文 ぶん sentence
字|letter, character|ジ|-|漢字 かんじ kanji
漢|China, Chinese|カン|-|漢字 かんじ kanji
英|England, English, excellent|エイ|-|英語 えいご English
洋|ocean, Western|ヨウ|-|洋服 ようふく Western clothes
音|sound, noise|オン イン|おと ね|音楽 おんがく music
歌|song, sing|カ|うた うた.う|歌 うた song
写|copy, photograph|シャ|うつ.す|写真 しゃしん photo
映|reflect, project|エイ|うつ.る うつ.す|映画 えいが film
# n4 Doing things
作|make|サク サ|つく.る|作る つくる to make
使|use|シ|つか.う|使う つかう to use
用|use, business, task|ヨウ|もち.いる|用事 ようじ errand
持|hold, have|ジ|も.つ|持つ もつ to hold
待|wait|タイ|ま.つ|待つ まつ to wait
借|borrow|シャク|か.りる|借りる かりる to borrow
貸|lend|タイ|か.す|貸す かす to lend
売|sell|バイ|う.る|売る うる to sell
集|gather, collect|シュウ|あつ.まる あつ.める|集める あつめる to collect
建|build|ケン|た.てる|建てる たてる to build
# n4 Mind and body
思|think|シ|おも.う|思う おもう to think
考|think, consider|コウ|かんが.える|考える かんがえる to think
知|know|チ|し.る|知る しる to know
意|mind, meaning, will|イ|-|意味 いみ meaning
心|heart, mind|シン|こころ|心 こころ heart
理|reason, logic|リ|-|料理 りょうり cooking
死|death, die|シ|し.ぬ|死ぬ しぬ to die
病|illness, sick|ビョウ|やまい|病気 びょうき illness
体|body|タイ テイ|からだ|体 からだ body
力|power, strength|リョク リキ|ちから|力 ちから power
# n4 Work
仕|serve, do|シ|つか.える|仕事 しごと work, a job
事|thing, matter|ジ|こと|事 こと thing
者|person, someone|シャ|もの|医者 いしゃ doctor
員|member, employee|イン|-|会社員 かいしゃいん office worker
業|business, industry|ギョウ ゴウ|わざ|授業 じゅぎょう lesson
工|craft, construction|コウ ク|-|工場 こうじょう factory
主|master, main, owner|シュ|ぬし おも|主人 しゅじん husband
住|live, reside|ジュウ|す.む|住む すむ to live
品|goods, article|ヒン|しな|品物 しなもの goods
物|thing, object|ブツ モツ|もの|物 もの thing
# n4 Useful words
同|same|ドウ|おな.じ|同じ おなじ same
別|separate, different|ベツ|わか.れる|特別 とくべつ special
特|special|トク|-|特に とくに especially
不|not, un, non|フ ブ|-|不便 ふべん inconvenient
以|by means of, compared with|イ|-|以上 いじょう more than
代|substitute, era, generation, fee|ダイ タイ|か.わる よ|時代 じだい era
度|degree, times|ド|たび|今度 こんど next time
有|have, exist|ユウ ウ|あ.る|有名 ゆうめい famous
元|origin, former|ゲン ガン|もと|元気 げんき healthy, well
正|correct, right, proper|セイ ショウ|ただ.しい|正しい ただしい correct
# n4 More words
公|public|コウ ク|おおやけ|公園 こうえん park
計|measure, plan|ケイ|はか.る|時計 とけい clock
注|pour, note, attention|チュウ|そそ.ぐ|注意 ちゅうい caution
画|picture, drawing, stroke|ガ カク|-|映画 えいが film
楽|fun, music, comfort|ガク ラク|たの.しい|楽しい たのしい fun
紙|paper|シ|かみ|紙 かみ paper
服|clothes|フク|-|服 ふく clothes
`;
  const GROUPS = [
    { id: 'n5', name: 'N5' },
    { id: 'n4', name: 'N4' },
  ];
  // Shapes that are easy to mix up. They become the first wrong options in a choice question.
  const LOOKS = ['日目白自百', '目見', '人入八', '大犬天', '木本休体', '千午牛', '右左', '土工', '上止正', '待持特時', '間聞開問',
    '話語読試計', '買員', '夕多名', '母毎海', '東車', '住注主', '方万', '力九', '字学子', '京高', '雨電', '田町男', '姉妹始',
    '茶花', '飯飲館', '送運道通近週', '売読', '新親', '立音', '小少', '起走', '仕代体作', '理野', '教考者', '動重', '強弟',
    '屋室', '昼書', '貸代', '西四', '一二三', '川三'];

  // ---------- romaji ----------
  // Every kana a reading uses, with its spellings: Hepburn first, then Kunrei and Nihon-shiki.
  const SYLLABLES = `あa いi うu えe おo かka きki くku けke こko さsa しshi/si すsu せse そso たta ちchi/ti つtsu/tu てte とto
    なna にni ぬnu ねne のno はha ひhi ふfu/hu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro
    わwa をwo/o んn/nn がga ぎgi ぐgu げge ごgo ざza じji/zi ずzu ぜze ぞzo だda ぢji/di/zi づzu/du でde どdo
    ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo きゃkya きゅkyu きょkyo しゃsha/sya しゅshu/syu しょsho/syo
    ちゃcha/tya/cya ちゅchu/tyu/cyu ちょcho/tyo/cyo にゃnya にゅnyu にょnyo ひゃhya ひゅhyu ひょhyo みゃmya みゅmyu みょmyo
    りゃrya りゅryu りょryo ぎゃgya ぎゅgyu ぎょgyo じゃja/zya/jya じゅju/zyu/jyu じょjo/zyo/jyo びゃbya びゅbyu びょbyo ぴゃpya ぴゅpyu ぴょpyo`
    .trim().split(/\s+/).map(s => s.match(/^([ぁ-ゖ]+)(.+)$/).slice(1));
  const SPELL = new Map(SYLLABLES.map(([k, r]) => [k, r.split('/')]));
  /** Katakana as hiragana: the two sit 0x60 apart in Unicode. */
  const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  /** Every way a reading may be typed, Hepburn first. っ doubles the next letter; ん before a vowel or y is nn. */
  function romaji(kana) {
    const s = toHira(kana), parts = [];
    for (let i = 0; i < s.length;) {
      let double = false;
      if (s[i] === 'っ') { double = true; i++; }
      const two = SPELL.get(s.slice(i, i + 2)), n = two ? 2 : 1, own = two || SPELL.get(s[i]);
      if (!own) throw new Error(`No romaji for ${s[i]} in ${kana}`);
      let ways = own;
      if (s[i] === 'ん') ways = /^[あいうえおやゆよ]/.test(s[i + 1] || '') ? ['nn'] : ['n', 'nn'];
      if (double) ways = ways.flatMap(w => (w.startsWith('ch') ? ['t' + w, 'c' + w] : [w[0] + w]));
      parts.push(ways);
      i += n;
    }
    return parts.reduce((all, ways) => all.flatMap(a => ways.map(w => a + w)), ['']);
  }

  // ---------- reading the list ----------
  const ITEMS = [], ROWS = [];
  for (const line of TEXT.trim().split('\n')) {
    const head = line.match(/^# (\S+) (.+)$/);
    if (head) {
      const [, group, name] = head;
      ROWS.push({ id: name.toLowerCase().replace(/\W+/g, '-'), group, name, cells: [] });
      continue;
    }
    const [id, meanings, on, kun, word] = line.split('|');
    const [text, wordKana, ...en] = word.split(' ');
    const row = ROWS[ROWS.length - 1];
    const kuns = kun === '-' ? [] : kun.split(' ').map(k => ({ kana: k.replace('.', ''), written: k.includes('.') ? id + k.split('.')[1] : null }));
    const readings = [...on.split(' '), ...kuns.map(k => k.kana)];
    const item = {
      id, group: row.group, row: row.id,
      meanings: meanings.split(', '), on: on.split(' '), kun: kuns, readings,
      spellings: { reading: [...new Set(readings.flatMap(romaji))] },
      word: { text, kana: wordKana, en: en.join(' ') },
    };
    item.spellings.meaning = [...new Set(item.meanings.map(m => m.toLowerCase()).flatMap(m => [m, m.replace(/'/g, '')]).flatMap(m => [m, `to ${m}`]))];
    item.romaji = romaji(readings[0])[0];
    ITEMS.push(item);
    row.cells.push(item);
  }
  for (const r of ROWS) r.label = r.cells[0].id;
  const BY_ID = new Map(ITEMS.map(i => [i.id, i]));
  const ROW_BY_ID = new Map(ROWS.map(r => [r.id, r]));
  const LOOK_GROUPS = LOOKS.map(g => [...g].map(c => BY_ID.get(c)).filter(Boolean));
  const lookalikes = item => [...new Set(LOOK_GROUPS.filter(g => g.includes(item)).flat())].filter(c => c !== item);

  /** The kanji's readings as they are said, for showing: on in katakana, kun in hiragana. */
  const readingText = item => item.readings.join(', ');
  /** The word with the kanji left out, for Listen. */
  const gap = item => item.word.text.replace(item.id, '□');

  // ---------- typed answers ----------
  const MODES = { meaning: 'Meaning', reading: 'Reading', recall: 'Recall', listen: 'Listen' };
  const TYPED = { meaning: true, reading: true };
  /** What the box holds, as it is compared: lower case, letters (and spaces for a meaning), one space between words. */
  const clean = (mode, text) => (mode === 'reading' ? text.toLowerCase().replace(/[^a-z]/g, '') : text.toLowerCase().replace(/[^a-z' -]/g, '').replace(/\s+/g, ' ').replace(/^ /, ''));
  /** 'right' once the text is an answer, 'partial' while it can still become one, else 'wrong'. */
  function check(item, mode, text) {
    const t = clean(mode, text), all = item.spellings[mode];
    if (all.includes(t.trim())) return 'right';
    return all.some(s => s.startsWith(t)) ? 'partial' : 'wrong';
  }
  /** Right, and no longer answer begins with it, so it can move on without Enter. */
  const complete = (item, mode, text) => {
    const t = clean(mode, text).trim();
    return check(item, mode, t) === 'right' && !item.spellings[mode].some(s => s !== t && s.startsWith(t));
  };

  // ---------- random helpers (rng is injectable, for tests) ----------
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(rng, list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function weighted(rng, keys, weight) {
    const total = keys.reduce((t, k) => t + weight[k], 0);
    let r = rng() * total;
    for (const k of keys) { r -= weight[k]; if (r < 0) return k; }
    return keys[keys.length - 1];
  }

  /**
   * Two kanji that could both be the answer are never offered together: in Recall, those that share a meaning
   * (話 and 言 are both "say"); in Listen, those that share a reading (校 and 高 are both コウ).
   */
  const clash = (mode, a, b) => (mode === 'listen'
    ? a.readings.some(r => b.readings.includes(r))
    : a.spellings.meaning.some(m => b.spellings.meaning.includes(m)));
  /**
   * Four options for a choice question: up to two look-alikes first, then kanji from the same row and from what is
   * being studied, then the same level. The answer's place is uniform.
   */
  function options(item, mode, pool, rng = Math.random, n = 4) {
    const ok = c => c !== item && !clash(mode, c, item);
    const looks = shuffle(rng, lookalikes(item).filter(ok)).slice(0, 2);
    const close = shuffle(rng, [...new Set([...pool, ...ITEMS.filter(c => c.row === item.row)])].filter(ok));
    const rest = shuffle(rng, ITEMS.filter(c => ok(c) && c.group === item.group));
    const out = [];
    for (const c of [...looks, ...close, ...rest, ...shuffle(rng, ITEMS.filter(ok))]) {
      if (out.length === n - 1) break;
      if (!out.includes(c) && !out.some(o => clash(mode, o, c))) out.push(c);
    }
    out.splice(Math.floor(rng() * (out.length + 1)), 0, item);
    return out;
  }

  // ---------- what has been learned ----------
  // A fact is one kanji in one mode, keyed "mode:kanji". It keeps its last six attempts: time in ms if right, -1 if
  // wrong. An empty list means it has been introduced but not yet answered. These are Kana's rules (kana-trainer/kana.js),
  // with more time for typing English and romaji.
  const KEEP = 6;
  const GOALS = { meaning: 4000, reading: 4000, recall: 3000, listen: 3000 };
  const factKey = (mode, item) => `${mode}:${item.id}`;
  function parseKey(key) {
    const [mode, id] = key.split(':');
    return { mode, item: BY_ID.get(id) };
  }
  function quantile(sorted, q) {
    const i = (sorted.length - 1) * q, lo = Math.floor(i);
    return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
  }
  function fact(facts, key) {
    const h = facts[key], goal = GOALS[key.split(':')[0]] ?? 0;
    if (!h) return { seen: false, tries: 0, median: null, missed: false, known: false };
    const rights = h.filter(t => t >= 0);
    const median = rights.length ? quantile(rights.slice(-5).sort((a, b) => a - b), 0.5) : null;
    const missed = h.slice(-2).includes(-1);
    return { seen: true, tries: h.length, median, missed, known: rights.length >= 3 && median <= goal && !missed };
  }
  function record(facts, key, ms) {
    const h = (facts[key] ||= []);
    h.push(ms === null ? -1 : Math.round(ms));
    if (h.length > KEEP) h.splice(0, h.length - KEEP);
  }
  const introduce = (facts, key) => { facts[key] ||= []; };

  // ---------- lifetime counts ----------
  /** what is 'seen' when a kanji is shown, then 'right' (with ms) or 'wrong' for the first answer to it. */
  function count(stats, key, what, ms = null, now = Date.now()) {
    const s = (stats[key] ||= { seen: 0, right: 0, wrong: 0, best: null, last: null });
    if (what === 'seen') { s.seen++; s.last = now; }
    else if (what === 'right') { s.right++; if (ms !== null && (s.best === null || ms < s.best)) s.best = Math.round(ms); }
    else if (what === 'wrong') s.wrong++;
    return s;
  }
  const validCount = s => s && ['seen', 'right', 'wrong'].every(k => Number.isInteger(s[k]) && s[k] >= 0)
    && ['best', 'last'].every(k => s[k] === null || (typeof s[k] === 'number' && Number.isFinite(s[k]) && s[k] >= 0));

  // ---------- choosing the next one: the same as Kana's Practice (kana-trainer/kana.js) ----------
  const EVERY = 3, HOUR = 3_600_000;
  /**
   * How much to ask a seen fact: three equal parts, each from 0 to 1. Seen few times (its lifetime count), not asked for a
   * long time (half after an hour, nearly all after a day), and slow or missed (half at the goal, all at twice the goal).
   */
  function balance(f, s, goal, now) {
    const few = 3 / (3 + (s?.seen ?? f.tries));
    const ago = typeof s?.last === 'number' ? Math.max(0, now - s.last) : Infinity;
    const stale = ago === Infinity ? 1 : ago / (ago + HOUR);
    const hard = f.missed || f.median === null ? 1 : Math.min(1, f.median / goal / 2);
    return few + stale + hard + 0.05;
  }
  /**
   * The next fact. New ones are never held back: the first two come in at once, then one in every three questions, in
   * list order, until every chosen kanji has been met. Otherwise a seen one, by balance, avoiding the last few asked.
   * sinceFresh is how many questions have been asked since the last new one.
   */
  function pickNext(facts, stats, keys, { rng = Math.random, recent = [], sinceFresh = Infinity, now = Date.now() } = {}) {
    const all = keys.map(k => [k, fact(facts, k)]);
    const seen = all.filter(([, f]) => f.seen), fresh = all.find(([, f]) => !f.seen);
    if (fresh && (seen.length < 2 || sinceFresh >= EVERY - 1)) return { key: fresh[0], fresh: true };
    const avoid = recent.slice(-Math.min(3, Math.floor(seen.length / 2)));
    const choice = seen.filter(([k]) => !avoid.includes(k));
    const list = choice.length ? choice : seen;
    return { key: weighted(rng, list.map(([k]) => k), Object.fromEntries(list.map(([k, f]) => [k, balance(f, stats[k], GOALS[k.split(':')[0]], now)]))), fresh: false };
  }

  function summary(facts, keys) {
    const fs = keys.map(k => fact(facts, k));
    const medians = fs.map(f => f.median).filter(m => m !== null);
    return {
      total: keys.length,
      seen: fs.filter(f => f.seen).length,
      known: fs.filter(f => f.known).length,
      average: medians.length ? medians.reduce((a, b) => a + b, 0) / medians.length : null,
    };
  }

  /** The facts for a practice set, in list order: every chosen row. */
  const poolKeys = (mode, rowIds) => ROWS.filter(r => rowIds.includes(r.id)).flatMap(r => r.cells.map(i => factKey(mode, i)));
  /** The first row in list order that is not yet chosen, to suggest once the chosen ones are known. */
  const nextRow = rowIds => ROWS.find(r => !rowIds.includes(r.id)) || null;
  /** Known in any mode: what the larp meter counts. */
  const knownAnywhere = facts => ITEMS.filter(i => Object.keys(MODES).some(m => fact(facts, factKey(m, i)).known)).length;

  const api = { ITEMS, ROWS, GROUPS, MODES, TYPED, GOALS, BY_ID, ROW_BY_ID, LOOKS, toHira, romaji, readingText, gap, lookalikes,
    clean, check, complete, clash, options, seeded, shuffle, factKey, parseKey, fact, record, introduce, count, validCount, balance,
    pickNext, summary, poolKeys, nextRow, knownAnywhere };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Kanji = api;
})(typeof window !== 'undefined' ? window : globalThis);
