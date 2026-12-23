/* Words, phrases and sentences in kana for the Words tab, and the rules for typing them in romaji. No DOM here, so node can
   test it. This is reading practice only: nothing here counts for the per-kana progress or the larp meter. */
(function (root) {
  'use strict';

  // "# id Theme name" starts a theme. Then one per line: w (word), p (phrase), s (sentence) or l (longer sentence), the kana,
  // and the meaning. Sentences are spaced between words, as in children's books, since they have no kanji to show where words
  // begin. To add a topic, add a theme; the page lists it by itself.
  const TEXT = `
# basics Everyday basics
w|ひと|person
w|おとこのひと|man
w|おんなのひと|woman
w|こども|child
w|ともだち|friend
w|なまえ|name
w|ほん|book
w|かさ|umbrella
w|かばん|bag
w|かぎ|key
w|とけい|clock, watch
w|めがね|glasses
w|でんわ|telephone
w|しんぶん|newspaper
w|てがみ|letter
w|しゃしん|photograph
w|みず|water
w|いえ|house
w|くるま|car
w|みち|road
w|まち|town
w|ふるい|old
w|あたらしい|new
w|おおきい|big
w|ちいさい|small
w|いい|good
w|わるい|bad
w|たかい|expensive, tall
w|やすい|cheap
w|ちょっと|a little
w|いっしょに|together
w|たくさん|a lot
w|ぜんぶ|all of it
w|ひとつ|one (thing)
w|ふたつ|two (things)
w|みっつ|three (things)
w|ここ|here
w|そこ|there
w|あそこ|over there
w|どこ|where
w|だれ|who
w|なに|what
w|いつ|when
w|どうして|why
w|はい|yes
w|いいえ|no
w|テレビ|television
w|カメラ|camera
w|ペン|pen
w|ボールペン|ballpoint pen
w|ティッシュ|tissue
w|メール|email
w|トイレ|toilet
w|ドア|door
w|テーブル|table
p|おはよう ございます|good morning
p|こんにちは|hello
p|こんばんは|good evening
p|おやすみなさい|good night
p|さようなら|goodbye
p|ありがとう|thanks
p|ありがとう ございます|thank you very much
p|どういたしまして|you're welcome
p|すみません|excuse me
p|ごめんなさい|I'm sorry
p|はじめまして|nice to meet you
p|よろしく おねがいします|pleased to meet you (please treat me well)
p|おげんきですか|how are you?
p|げんきです|I'm fine
p|わかりました|understood
p|わかりません|I don't understand
p|ちょっと まって ください|please wait a moment
p|もう いちど おねがいします|once more, please
p|だいじょうぶです|it's all right
p|じゃあ また あした|see you tomorrow
p|また こんど|another time
p|そうですね|that's right, isn't it
p|ほんとうですか|really?
p|はい そうです|yes, that's right
p|いいえ ちがいます|no, that's wrong
p|しつれいします|excuse me (coming in or leaving)
p|おさきに しつれいします|excuse me for leaving first
s|わたしは がくせいです|I am a student
s|これは なんですか|what is this?
s|それは わたしの ほんです|that is my book
s|わたしの なまえは たなかです|my name is Tanaka
s|あの ひとは だれですか|who is that person?
s|どこから きましたか|where are you from?
s|イギリスから きました|I came from Britain
s|これは わたしの かさです|this is my umbrella
s|かぎが ありません|the key isn't here
s|にほんごが すこし わかります|I understand a little Japanese
s|えいごが わかりますか|do you understand English?
s|ゆっくり はなして ください|please speak slowly
s|もう いちど いって ください|please say it once more
s|ここに なまえを かいて ください|please write your name here
s|わたしは にじゅうさいです|I am twenty years old
s|それは いいですね|that sounds good
s|ちょっと わかりません|I'm not quite sure
l|すみません もう すこし ゆっくり はなして ください|excuse me, please speak a little more slowly
l|にほんごは まだ へたですが がんばります|my Japanese is still poor, but I'll do my best
# home Home and family
w|かぞく|family
w|おかあさん|mother
w|おとうさん|father
w|おにいさん|older brother
w|おねえさん|older sister
w|いもうと|younger sister
w|おとうと|younger brother
w|おじいさん|grandfather
w|おばあさん|grandmother
w|りょうしん|parents
w|あかちゃん|baby
w|へや|room
w|だいどころ|kitchen
w|おふろ|bath
w|げんかん|entrance hall
w|まど|window
w|いす|chair
w|つくえ|desk
w|ふとん|futon
w|れいぞうこ|fridge
w|せんたくき|washing machine
w|そうじ|cleaning
w|せんたく|laundry
w|くつした|socks
w|ようふく|clothes
w|ベッド|bed
w|シャワー|shower
w|アパート|flat, apartment
w|カーテン|curtain
w|ソファー|sofa
w|エアコン|air conditioner
w|スリッパ|slippers
w|タオル|towel
w|カレンダー|calendar
w|ペット|pet
p|ただいま|I'm home
p|おかえりなさい|welcome home
p|いってきます|I'm off (leaving home)
p|いってらっしゃい|see you later (to someone leaving)
p|おじゃまします|sorry to intrude (entering a home)
p|どうぞ あがって ください|please come in
p|おやすみ|night night
s|かぞくは よにんです|there are four people in my family
s|あには とうきょうに すんで います|my older brother lives in Tokyo
s|ちちは まいにち しごとに いきます|my father goes to work every day
s|いもうとは じゅっさいです|my younger sister is ten
s|ねこを かって います|I have a cat
s|へやが ちょっと さむいです|the room is a little cold
s|まどを あけても いいですか|may I open the window?
s|まいばん おふろに はいります|I take a bath every evening
s|あさ ろくじに おきます|I get up at six in the morning
s|よる じゅういちじに ねます|I go to bed at eleven at night
s|テレビを みながら ごはんを たべます|I eat while watching TV
s|へやを そうじしました|I cleaned the room
s|せんたくを して ください|please do the laundry
s|ソファーで ねて しまいました|I fell asleep on the sofa
s|エアコンを つけましょうか|shall I turn on the air conditioner?
l|きょうは やすみだから うちで ゆっくり します|it's a day off today, so I'll relax at home
l|あめが ふって いるから まどを しめて ください|it's raining, so please close the window
l|あさごはんを たべてから はを みがきます|I brush my teeth after breakfast
# food Food and eating out
w|くだもの|fruit
w|やさい|vegetables
w|ぎゅうにゅう|milk
w|みそしる|miso soup
w|あさごはん|breakfast
w|ひるごはん|lunch
w|ばんごはん|dinner
w|ごはん|rice, a meal
w|たまご|egg
w|さかな|fish
w|にく|meat
w|とりにく|chicken
w|ぶたにく|pork
w|ぎゅうにく|beef
w|おにぎり|rice ball
w|すし|sushi
w|てんぷら|tempura
w|やきとり|grilled chicken skewers
w|おべんとう|packed lunch
w|おかし|sweets
w|おちゃ|tea
w|しょうゆ|soy sauce
w|さとう|sugar
w|しお|salt
w|はし|chopsticks
w|きっさてん|café
w|おいしい|tasty
w|まずい|tastes bad
w|あまい|sweet
w|からい|spicy
w|しょっぱい|salty
w|すっぱい|sour
w|コーヒー|coffee
w|ジュース|juice
w|ビール|beer
w|ワイン|wine
w|ラーメン|ramen
w|カレーライス|curry and rice
w|ハンバーガー|hamburger
w|サンドイッチ|sandwich
w|スパゲッティ|spaghetti
w|アイスクリーム|ice cream
w|チョコレート|chocolate
w|ケーキ|cake
w|パン|bread
w|サラダ|salad
w|スープ|soup
w|ピザ|pizza
w|ステーキ|steak
w|チーズ|cheese
w|クッキー|biscuit
w|バナナ|banana
w|トマト|tomato
w|フォーク|fork
w|ナイフ|knife
w|スプーン|spoon
w|メニュー|menu
w|レストラン|restaurant
p|いただきます|said before eating
p|ごちそうさまでした|said after eating
p|おなかが すきました|I'm hungry
p|のどが かわきました|I'm thirsty
p|おいしいです|it's delicious
p|おかわり ください|another helping, please
p|メニューを ください|the menu, please
p|おかいけい おねがいします|the bill, please
p|なんめいさまですか|how many people?
p|ふたりです|two people
p|おすすめは なんですか|what do you recommend?
s|まいあさ コーヒーを のみます|I drink coffee every morning
s|きのう すしを たべました|I ate sushi yesterday
s|この ケーキは とても おいしいです|this cake is very tasty
s|みずを ください|water, please
s|わたしは さかなが すきです|I like fish
s|にくは あまり たべません|I don't eat much meat
s|この ラーメンは からいです|this ramen is spicy
s|ひるごはんを いっしょに たべませんか|shall we have lunch together?
s|コーヒーと ケーキを おねがいします|coffee and cake, please
s|おはしで たべられますか|can you eat with chopsticks?
s|やさいが すきじゃ ありません|I don't like vegetables
s|ビールを もう いっぱい ください|one more beer, please
s|おべんとうを つくりました|I made a packed lunch
s|この みせの パンは おいしいです|this shop's bread is good
l|おなかが すいたから なにか たべに いきましょう|I'm hungry, so let's go and eat something
l|この レストランは たかいけど とても おいしいです|this restaurant is expensive, but very tasty
l|ばんごはんを たべてから コーヒーを のみました|I had coffee after dinner
l|にほんの りょうりの なかで てんぷらが いちばん すきです|of Japanese food, I like tempura best
# travel Travel and getting around
w|でんしゃ|train
w|じてんしゃ|bicycle
w|ひこうき|aeroplane
w|しんかんせん|bullet train
w|ちかてつ|underground railway
w|えき|station
w|くうこう|airport
w|みなと|harbour
w|きっぷ|ticket
w|りょこう|travel
w|ちず|map
w|みぎ|right
w|ひだり|left
w|まっすぐ|straight on
w|かど|corner
w|しんごう|traffic lights
w|かんこう|sightseeing
w|おみやげ|souvenir
w|よやく|booking
w|ゆうびんきょく|post office
w|ホテル|hotel
w|タクシー|taxi
w|バス|bus
w|バスてい|bus stop
w|エレベーター|lift
w|パスポート|passport
w|スーツケース|suitcase
w|チケット|ticket (for a show or flight)
w|フェリー|ferry
w|ガイドブック|guidebook
w|にほん|Japan
w|とうきょう|Tokyo
w|おおさか|Osaka
w|きょうと|Kyoto
w|ちゅうごく|China
w|かんこく|South Korea
w|アメリカ|America
w|イギリス|Britain
w|フランス|France
w|ドイツ|Germany
w|イタリア|Italy
w|スペイン|Spain
w|カナダ|Canada
w|オーストラリア|Australia
p|トイレは どこですか|where is the toilet?
p|えいごが はなせますか|can you speak English?
p|きを つけて|take care
p|いい たびを|have a good trip
p|みちに まよいました|I'm lost
p|ここで とめて ください|please stop here
p|この えきまで おねがいします|to this station, please
p|しゃしんを とって もらえますか|could you take a photo of us?
s|えきは どこですか|where is the station?
s|らいねん にほんへ いきたいです|I want to go to Japan next year
s|ここで しゃしんを とっても いいですか|may I take photos here?
s|バスは なんじに きますか|what time does the bus come?
s|まっすぐ いって ください|please go straight on
s|つぎの かどを みぎに まがって ください|please turn right at the next corner
s|くうこうまで どのくらい かかりますか|how long does it take to the airport?
s|きっぷは どこで かいますか|where do I buy a ticket?
s|この でんしゃは きょうとに いきますか|does this train go to Kyoto?
s|ホテルを よやくしました|I booked a hotel
s|パスポートを なくしました|I lost my passport
s|ちずを かいて もらえますか|could you draw me a map?
s|きょうとで おてらを みました|I saw temples in Kyoto
s|タクシーで ホテルに かえりました|I went back to the hotel by taxi
l|しんかんせんで とうきょうから おおさかまで いきました|I went from Tokyo to Osaka by bullet train
l|すみません えきへ いく みちを おしえて ください|excuse me, could you tell me the way to the station?
l|ひこうきが おくれたので ホテルに つくのが おそく なりました|the plane was late, so I got to the hotel late
l|なつやすみに かぞくと ほっかいどうへ りょこうに いきました|in the summer holidays I went to Hokkaido with my family
# shopping Shopping and money
w|おかね|money
w|さいふ|wallet
w|みせ|shop
w|ぎんこう|bank
w|ねだん|price
w|はんがく|half price
w|ひゃくえん|a hundred yen
w|せんえん|a thousand yen
w|いちまんえん|ten thousand yen
w|くつ|shoes
w|ぼうし|hat
w|デパート|department store
w|スーパー|supermarket
w|コンビニ|convenience store
w|レシート|receipt
w|クレジットカード|credit card
w|プレゼント|present
w|シャツ|shirt
w|セーター|jumper
w|ジーンズ|jeans
w|スカート|skirt
w|ネクタイ|tie
w|サイズ|size
w|セール|sale
p|いらっしゃいませ|welcome (in a shop or restaurant)
p|これを ください|this one, please
p|いくらですか|how much is it?
p|みて いるだけです|I'm just looking
p|ふくろは いりません|I don't need a bag
p|カードで おねがいします|by card, please
p|また きます|I'll come again
s|スーパーで パンを かいました|I bought bread at the supermarket
s|この シャツは いくらですか|how much is this shirt?
s|もっと やすいのは ありますか|is there a cheaper one?
s|きて みても いいですか|may I try it on?
s|あかい かばんが ほしいです|I want a red bag
s|カードは つかえますか|can I pay by card?
s|ははに プレゼントを かいました|I bought a present for my mother
s|コンビニは あさまで あいて います|the convenience store is open until morning
s|この くつは ちょっと ちいさいです|these shoes are a little small
s|ぜんぶで せんえんです|that's a thousand yen altogether
l|この セーターは すてきですけど ちょっと たかいですね|this jumper is lovely, but a bit expensive
l|おかねが ないから きょうは なにも かいません|I have no money, so I won't buy anything today
l|デパートで ちちの たんじょうびの プレゼントを さがしました|I looked for a birthday present for my father at the department store
# school School and work
w|がっこう|school
w|せんせい|teacher
w|がくせい|student
w|しゅくだい|homework
w|べんきょう|studying
w|しけん|exam
w|きょうしつ|classroom
w|としょかん|library
w|じしょ|dictionary
w|えんぴつ|pencil
w|けしゴム|rubber, eraser
w|ひらがな|hiragana
w|かたかな|katakana
w|かんじ|kanji
w|にほんご|Japanese (the language)
w|えいご|English
w|しつもん|question
w|こたえ|answer
w|だいがく|university
w|しごと|work
w|かいしゃ|company
w|かいぎ|meeting
w|しゃちょう|company president
w|やすみ|holiday, day off
w|ざんぎょう|overtime
w|ノート|notebook
w|テスト|test
w|クラス|class
w|アルバイト|part-time job
w|コンピューター|computer
w|プリンター|printer
w|インターネット|internet
w|ウェブサイト|website
w|メールアドレス|email address
w|スマートフォン|smartphone
p|おつかれさまでした|thanks for your hard work
p|がんばって ください|good luck
p|しつもんが あります|I have a question
p|わかる ひとは いますか|does anyone know?
s|でんしゃで がっこうへ いきます|I go to school by train
s|にほんごを べんきょうして います|I am studying Japanese
s|としょかんで ほんを よみます|I read books at the library
s|メールを おくりました|I sent an email
s|あしたは しけんが あります|I have an exam tomorrow
s|しゅくだいを わすれました|I forgot my homework
s|この かんじは むずかしいです|this kanji is difficult
s|せんせいに しつもんしました|I asked the teacher a question
s|だいがくで えいごを おしえて います|I teach English at a university
s|かいぎは なんじからですか|what time does the meeting start?
s|しごとは なんですか|what is your job?
s|かいしゃに おくれました|I was late for work
s|じしょを かして ください|please lend me a dictionary
s|コンビニで アルバイトを して います|I work part-time at a convenience store
l|しゅくだいが おわったら いっしょに あそびましょう|let's play together when the homework is done
l|あしたは しけんが あるから こんばんは べんきょうします|I have an exam tomorrow, so tonight I'll study
l|まいにち すこしずつ にほんごを べんきょうして います|I study Japanese a little every day
l|しごとが いそがしくて あまり ねて いません|work is busy, so I haven't slept much
# time Time and weather
w|きのう|yesterday
w|きょう|today
w|あした|tomorrow
w|あさって|the day after tomorrow
w|おととい|the day before yesterday
w|まいにち|every day
w|まいあさ|every morning
w|こんしゅう|this week
w|らいしゅう|next week
w|せんしゅう|last week
w|ことし|this year
w|らいねん|next year
w|きょねん|last year
w|ゆうがた|evening
w|ごぜん|morning (a.m.)
w|ごご|afternoon (p.m.)
w|げつようび|Monday
w|かようび|Tuesday
w|すいようび|Wednesday
w|もくようび|Thursday
w|きんようび|Friday
w|どようび|Saturday
w|にちようび|Sunday
w|たんじょうび|birthday
w|はる|spring
w|なつ|summer
w|あき|autumn
w|ふゆ|winter
w|てんき|weather
w|あめ|rain
w|ゆき|snow
w|くもり|cloudy
w|はれ|sunny
w|かぜ|wind
w|たいふう|typhoon
w|あつい|hot
w|さむい|cold
w|あたたかい|warm
w|すずしい|cool
p|いい てんきですね|nice weather, isn't it?
p|あついですね|it's hot, isn't it?
p|さむいですね|it's cold, isn't it?
p|おめでとう ございます|congratulations
p|あけまして おめでとう ございます|happy new year
p|おたんじょうび おめでとう|happy birthday
s|きょうは いい てんきですね|nice weather today, isn't it?
s|あしたは あめが ふります|it will rain tomorrow
s|いま なんじですか|what time is it now?
s|にちようびに なにを しますか|what will you do on Sunday?
s|いま さんじはんです|it's half past three now
s|きょうは なんようびですか|what day is it today?
s|ゆきが ふって います|it's snowing
s|なつは とても あついです|summer is very hot
s|ふゆやすみは いつからですか|when do the winter holidays start?
s|かいぎは ごご にじからです|the meeting is from two in the afternoon
s|たんじょうびは いつですか|when is your birthday?
s|きょうは かぜが つよいです|the wind is strong today
s|あしたは はれるでしょう|it will probably be sunny tomorrow
l|あめが ふって いるから かさを もって いきます|it's raining, so I'll take an umbrella
l|はるに なったら さくらを みに いきたいです|when spring comes, I want to go and see the cherry blossoms
l|けさは さむかったけど ひるから あたたかく なりました|it was cold this morning, but it got warm from midday
# feelings People and feelings
w|うれしい|happy
w|かなしい|sad
w|たのしい|fun
w|さびしい|lonely
w|こわい|scary
w|おもしろい|interesting
w|つまらない|boring
w|むずかしい|difficult
w|やさしい|easy, gentle
w|いそがしい|busy
w|はずかしい|embarrassed
w|うつくしい|beautiful
w|きれい|pretty, clean
w|かわいい|cute
w|かっこいい|cool, good-looking
w|しんせつ|kind
w|げんき|healthy, lively
w|しずか|quiet
w|にぎやか|lively (a place)
w|すき|liked
w|きらい|disliked
w|だいすき|loved
w|じょうず|good at
w|へた|bad at
w|ねむい|sleepy
w|つかれた|tired
w|びっくり|surprised
w|しんぱい|worry
w|あんしん|relief
w|けっこん|marriage
w|かれし|boyfriend
w|かのじょ|girlfriend
w|ハンサム|handsome
w|ストレス|stress
p|うれしいです|I'm happy
p|ざんねんです|that's a shame
p|よかったですね|that's great
p|きに しないで|don't worry about it
p|しんぱいしないで ください|please don't worry
p|がんばります|I'll do my best
p|すごいですね|that's amazing
s|ねこが すきです|I like cats
s|わたしは とても うれしいです|I am very happy
s|きょうは ちょっと つかれました|I'm a little tired today
s|かれは とても しんせつです|he is very kind
s|あの ひとは うたが じょうずです|that person is good at singing
s|わたしは りょうりが へたです|I'm bad at cooking
s|この えいがは こわかったです|this film was scary
s|ひとりで さびしいです|I'm lonely on my own
s|ともだちに あえて うれしかったです|I was glad to see my friend
s|むしが きらいです|I don't like insects
s|しずかに して ください|please be quiet
l|しけんに ごうかくしたので とても うれしいです|I passed the exam, so I'm very happy
l|ともだちが ひっこして しまって さびしいです|my friend has moved away and I'm lonely
l|はじめは こわかったけど だんだん たのしく なりました|it was scary at first, but it became fun
# free Hobbies and free time
w|しゅみ|hobby
w|おんがく|music
w|えいが|film
w|えいがかん|cinema
w|ざっし|magazine
w|うた|song
w|え|picture
w|さんぽ|walk
w|つり|fishing
w|りょうり|cooking
w|どくしょ|reading
w|やきゅう|baseball
w|すいえい|swimming
w|はなび|fireworks
w|ゲーム|game
w|サッカー|football
w|テニス|tennis
w|バスケットボール|basketball
w|ピアノ|piano
w|ギター|guitar
w|バイオリン|violin
w|ダンス|dance
w|カラオケ|karaoke
w|キャンプ|camping
w|ジョギング|jogging
w|ハイキング|hiking
w|スキー|skiing
w|ドラマ|TV drama
w|アニメ|anime
w|マンガ|manga
w|コンサート|concert
w|パーティー|party
w|ファッション|fashion
w|ニュース|news
p|いっしょに いきませんか|would you like to come too?
p|いいですね|sounds good
p|たのしかったです|it was fun
p|ひまですか|are you free?
s|ともだちと えいがを みました|I watched a film with a friend
s|しゅうまつに テニスを します|I play tennis at the weekend
s|しゅみは なんですか|what is your hobby?
s|わたしの しゅみは どくしょです|my hobby is reading
s|ピアノを ひく ことが できます|I can play the piano
s|カラオケで うたいました|I sang at karaoke
s|にちようびに こうえんを さんぽしました|I took a walk in the park on Sunday
s|アニメを みるのが すきです|I like watching anime
s|サッカーの しあいを みに いきました|I went to watch a football match
s|あした ひまですか|are you free tomorrow?
s|いっしょに ゲームを しましょう|let's play a game together
s|ギターを ならって います|I'm learning the guitar
l|ひまな ときは たいてい おんがくを ききながら ほんを よみます|in my free time I usually read while listening to music
l|らいしゅうの どようびに ともだちと キャンプに いく つもりです|I'm going camping with friends next Saturday
l|えいがを みた あとで カフェで コーヒーを のみました|after the film I had a coffee in a café
# health Body and health
w|からだ|body
w|あたま|head
w|かお|face
w|め|eye
w|みみ|ear
w|はな|nose
w|くち|mouth
w|て|hand
w|あし|leg, foot
w|おなか|stomach
w|せなか|back
w|かみ|hair
w|けんこう|health
w|びょういん|hospital
w|いしゃ|doctor
w|はいしゃ|dentist
w|くすり|medicine
w|ねつ|fever
w|せき|cough
w|けが|injury
w|きゅうきゅうしゃ|ambulance
w|マスク|mask
w|ジム|gym
w|ダイエット|diet
w|ストレッチ|stretching
w|ビタミン|vitamin
p|おだいじに|get well soon
p|だいじょうぶですか|are you all right?
p|たすけて|help!
p|きゅうきゅうしゃを よんで ください|please call an ambulance
s|あたまが いたいです|I have a headache
s|かぜを ひきました|I caught a cold
s|ねつが あります|I have a temperature
s|おなかが いたいです|I have a stomach ache
s|はが いたいです|I have toothache
s|くすりを のみました|I took some medicine
s|びょういんへ いきます|I'm going to the hospital
s|きょうは がっこうを やすみます|I'm staying off school today
s|まいあさ ジョギングを します|I go jogging every morning
s|よく ねて ください|get a good night's sleep
l|きのうから ねつが あるので きょうは しごとを やすみます|I've had a temperature since yesterday, so I'm taking today off work
l|けんこうの ために まいにち さんじゅっぷん あるいて います|I walk thirty minutes a day for my health
l|あしを けがしたので しばらく スポーツが できません|I hurt my leg, so I can't do sport for a while
# nature Nature and animals
w|やま|mountain
w|かわ|river
w|うみ|sea
w|みずうみ|lake
w|しま|island
w|もり|forest
w|そら|sky
w|ほし|star
w|つき|moon
w|たいよう|sun
w|くも|cloud
w|き|tree
w|さくら|cherry blossom
w|くさ|grass
w|いし|stone
w|こうえん|park
w|どうぶつえん|zoo
w|いぬ|dog
w|ねこ|cat
w|とり|bird
w|うま|horse
w|うし|cow
w|ぶた|pig
w|さる|monkey
w|くま|bear
w|うさぎ|rabbit
w|むし|insect
w|ぞう|elephant
w|きりん|giraffe
w|ライオン|lion
w|パンダ|panda
w|ペンギン|penguin
w|ゴリラ|gorilla
w|コアラ|koala
w|イルカ|dolphin
p|きれいですね|it's beautiful, isn't it?
p|みて みて|look, look!
s|うみで およぎました|I swam in the sea
s|やまに のぼりたいです|I want to climb a mountain
s|そらが あおいです|the sky is blue
s|ほしが きれいですね|the stars are beautiful, aren't they?
s|いぬを さんぽに つれて いきます|I take the dog for a walk
s|どうぶつえんで パンダを みました|I saw a panda at the zoo
s|ねこが ソファーで ねて います|the cat is sleeping on the sofa
s|この かわの みずは つめたいです|the water in this river is cold
s|こうえんに さくらが さいて います|the cherry trees in the park are in bloom
s|とりが ないて います|a bird is singing
l|てんきが よかったので かぞくと うみへ いきました|the weather was good, so I went to the sea with my family
l|やまの うえから みた けしきは とても きれいでした|the view from the top of the mountain was beautiful
l|なつの よるに かわの ちかくで はなびを みました|on a summer night I watched fireworks by the river
`;
  const KINDS = { w: 'Words', p: 'Phrases', s: 'Sentences', l: 'Longer sentences' };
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
      const show = h === 'ん' && /^[あいうえおやゆよ]/.test(toHira(chars[i + 1] || '')) ? "n'" : null;
      if (!ways) throw new Error(`No romaji for ${own} in ${text}`);
      const end = i + n >= chars.length || !isKana(chars[i + n]);
      if (end && (h === 'は' || h === 'へ') && i > 0 && isKana(chars[i - 1])) ways = h === 'は' ? ['ha', 'wa'] : ['he', 'e'];
      if (double) ways = ways.flatMap(w => (w.startsWith('ch') ? ['t' + w, 'c' + w] : [w[0] + w]));
      out.push({ text: double + own, ways, ...(show ? { show } : {}) });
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
  const romaji = parts => parts.map(p => (p.ways ? p.show || (/[はへをヲ]$/.test(p.text) ? p.ways.at(-1) : p.ways[0]) : p.text === ' ' ? ' ' : '')).join('');
  const kanaCount = text => [...text].filter(isKana).length;

  // ---------- the list ----------
  const THEMES = [], ITEMS = [];
  for (const line of TEXT.trim().split('\n')) {
    const head = line.match(/^# (\S+) (.+)$/);
    if (head) { THEMES.push({ id: head[1], name: head[2] }); continue; }
    const [kind, text, meaning] = line.split('|');
    const script = /[ァ-ヶ]/.test(text) ? (/[ぁ-ゖ]/.test(text) ? 'mixed' : 'k') : 'h';
    const parts = pieces(text);
    ITEMS.push({ id: text, n: ITEMS.length, theme: THEMES.at(-1).id, kind, text, meaning, script, parts, romaji: romaji(parts), kana: kanaCount(text) });
  }
  const THEME_IDS = THEMES.map(t => t.id);
  const BY_ID = new Map(ITEMS.map(i => [i.id, i]));
  /** Hiragana alone, anything with katakana in it, or both. */
  const fits = (item, script) => script === 'both' || (script === 'h' ? item.script === 'h' : item.script !== 'h');
  /** What a session can be dealt from: the chosen script, kinds and themes. */
  const choose = (script, kinds, themes = THEME_IDS) => ITEMS.filter(i => kinds.includes(i.kind) && themes.includes(i.theme) && fits(i, script));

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
  /** One session, as kept: kana per minute, the share of letters right first time, and meanings right of those not new. */
  function result(log) {
    const typed = log.filter(l => !l.helped);
    const kana = typed.reduce((t, l) => t + l.kana, 0), ms = typed.reduce((t, l) => t + l.ms, 0);
    const letters = log.reduce((t, l) => t + l.letters, 0), mistakes = log.reduce((t, l) => t + l.mistakes, 0);
    return {
      n: log.length,
      kpm: ms ? Math.round(kana / (ms / 60000)) : 0,
      accuracy: letters + mistakes ? letters / (letters + mistakes) : 1,
      // Meanings count only where they were asked (meaningRight is null when the meaning was just shown), and not for new ones.
      asked: log.filter(l => l.meaningRight != null && !l.fresh).length,
      meanings: log.filter(l => l.meaningRight && !l.fresh).length,
      fresh: log.filter(l => l.fresh).length,
    };
  }
  /**
   * The Kana speed board (web/src/larp.js): sessions of at least 10 read, with 90% or more of letters right first time, and
   * not faster than 400 kana a minute, which no one types. best is the fastest such session; average the mean of the last five
   * (null before there are any). Runs come from a browser, so anything odd is left out.
   */
  const SPEED = { least: 10, accuracy: 0.9, most: 400 };
  function speed(runs) {
    const ok = (Array.isArray(runs) ? runs : []).filter(r => validRun(r) && r.accuracy <= 1 && r.n >= SPEED.least && r.accuracy >= SPEED.accuracy && r.kpm > 0 && r.kpm <= SPEED.most)
      .sort((a, b) => a.at - b.at);
    const last = ok.slice(-5);
    return { best: ok.length ? Math.max(...ok.map(r => Math.round(r.kpm))) : 0, average: last.length ? Math.round(last.reduce((t, r) => t + r.kpm, 0) / last.length) : null };
  }
  const validRun = r => r && typeof r === 'object' && ['at', 'kpm', 'accuracy', 'n'].every(k => typeof r[k] === 'number' && Number.isFinite(r[k]) && r[k] >= 0);

  const api = { ITEMS, BY_ID, KINDS, SCRIPTS, THEMES, THEME_IDS, pieces, clean, progress, romaji, kanaCount, fits, choose, shuffle, deal, meanings, result, validRun, SPEED, speed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KanaPhrases = api;
})(typeof window !== 'undefined' ? window : globalThis);
