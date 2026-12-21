/* Situations for the Talk tab: the opening line, answers to it, and an example conversation. All of this is written by hand;
   the site gives only the scene to the model. */
(function (root) {
  'use strict';
  // One line each: who (> is you), Japanese, reading, English.
  const read = text => text.trim().split('\n').map(l => {
    const [first, kana, english] = l.split('|').map(s => s.trim()), me = first.startsWith('>');
    return { who: me ? 'me' : 'them', text: me ? first.slice(1).trim() : first, kana, english };
  });
  /** The first line of the example opens the conversation; ideas are answers to it. */
  const topic = (id, name, who, scene, ideas, example) => {
    const lines = read(example), { text, kana, english } = lines[0];
    return { id, name, who, scene, opening: { text, kana, english, ideas: read(ideas).map(({ who: _, ...i }) => i) }, example: lines };
  };
  const TOPICS = [
    topic('cafe', 'At a café', 'Waiter', 'You are a waiter in a small café; the learner is a customer.', `
コーヒーをください。 | コーヒーを ください。 | Coffee, please.
お茶とケーキをお願いします。 | おちゃと ケーキを おねがいします。 | Tea and cake, please.
おすすめは何ですか。 | おすすめは なんですか。 | What do you recommend?`, `
いらっしゃいませ。ご注文は何ですか。 | いらっしゃいませ。 ごちゅうもんは なんですか。 | Welcome. What would you like to order?
> コーヒーをください。 | コーヒーを ください。 | Coffee, please.
ホットとアイス、どちらがいいですか。 | ホットと アイス、 どちらが いいですか。 | Would you like it hot or iced?
> アイスをお願いします。 | アイスを おねがいします。 | Iced, please.
ほかに何かいかがですか。 | ほかに なにか いかがですか。 | Would you like anything else?
> いいえ、大丈夫です。いくらですか。 | いいえ、 だいじょうぶです。 いくらですか。 | No, that is all. How much is it?
四百円です。 | よんひゃくえんです。 | It is 400 yen.
> はい、どうぞ。ありがとうございます。 | はい、 どうぞ。 ありがとうございます。 | Here you are. Thank you.`),
    topic('meeting', 'Meeting someone', 'Yuki', 'You are Yuki, a student who has just met the learner at a party.', `
はじめまして。キコです。 | はじめまして。 キコです。 | Nice to meet you. I am Kiko.
私の名前はキコです。よろしくお願いします。 | わたしの なまえは キコです。 よろしく おねがいします。 | My name is Kiko. Pleased to meet you.
キコです。ゆきさんは学生ですか。 | キコです。 ゆきさんは がくせいですか。 | I am Kiko. Are you a student, Yuki?`, `
はじめまして、ゆきです。お名前は何ですか。 | はじめまして、 ゆきです。 おなまえは なんですか。 | Nice to meet you, I am Yuki. What is your name?
> はじめまして。キコです。よろしくお願いします。 | はじめまして。 キコです。 よろしく おねがいします。 | Nice to meet you. I am Kiko. Pleased to meet you.
どこから来ましたか。 | どこから きましたか。 | Where are you from?
> ポルトガルから来ました。 | ポルトガルから きました。 | I am from Portugal.
日本語が上手ですね。 | にほんごが じょうずですね。 | Your Japanese is good.
> いいえ、まだまだです。ゆきさんの趣味は何ですか。 | いいえ、 まだまだです。 ゆきさんの しゅみは なんですか。 | No, I still have a long way to go. What are your hobbies, Yuki?
音楽が好きです。 | おんがくが すきです。 | I like music.
> 私も音楽が好きです。 | わたしも おんがくが すきです。 | I like music too.`),
    topic('shop', 'Buying clothes', 'Shop assistant', 'You are an assistant in a clothes shop; the learner is a customer.', `
シャツをさがしています。 | シャツを さがしています。 | I am looking for a shirt.
青いシャツはありますか。 | あおい シャツは ありますか。 | Do you have a blue shirt?
見ているだけです。 | みている だけです。 | I am just looking.`, `
いらっしゃいませ。何をさがしていますか。 | いらっしゃいませ。 なにを さがしていますか。 | Welcome. What are you looking for?
> 青いシャツはありますか。 | あおい シャツは ありますか。 | Do you have a blue shirt?
はい、こちらです。 | はい、 こちらです。 | Yes, here it is.
> 少し小さいです。もっと大きいのはありますか。 | すこし ちいさいです。 もっと おおきいのは ありますか。 | It is a little small. Do you have a bigger one?
はい、あります。どうぞ。 | はい、 あります。 どうぞ。 | Yes, we do. Here you are.
> いいですね。いくらですか。 | いいですね。 いくらですか。 | This is nice. How much is it?
三千円です。 | さんぜんえんです。 | It is 3,000 yen.
> じゃあ、これをください。 | じゃあ、 これを ください。 | Then I will take this one.`),
    topic('way', 'Asking the way', 'Passer-by', 'You are a helpful passer-by near a station; the learner is a visitor who is lost.', `
駅はどこですか。 | えきは どこですか。 | Where is the station?
この近くにトイレはありますか。 | この ちかくに トイレは ありますか。 | Is there a toilet near here?
ホテルに行きたいです。 | ホテルに いきたいです。 | I want to go to my hotel.`, `
こんにちは。どこへ行きたいですか。 | こんにちは。 どこへ いきたいですか。 | Hello. Where do you want to go?
> すみません、駅はどこですか。 | すみません、 えきは どこですか。 | Excuse me, where is the station?
まっすぐ行って、右です。 | まっすぐ いって、 みぎです。 | Go straight, then it is on the right.
> 遠いですか。 | とおいですか。 | Is it far?
いいえ、歩いて五分です。 | いいえ、 あるいて ごふんです。 | No, it is five minutes on foot.
> すみません、もう一度お願いします。 | すみません、 もういちど おねがいします。 | Sorry, could you say that again?
歩いて五分です。 | あるいて ごふんです。 | It is five minutes on foot.
> わかりました。ありがとうございます。 | わかりました。 ありがとうございます。 | I understand. Thank you.`),
    topic('chat', 'Just chatting', 'Friend', 'You are a friendly acquaintance of the learner, chatting about daily life, food, hobbies and plans.', `
日本語を勉強しました。 | にほんごを べんきょうしました。 | I studied Japanese.
友達と映画を見ました。 | ともだちと えいがを みました。 | I watched a film with a friend.
何もしませんでした。 | なにも しませんでした。 | I did not do anything.`, `
こんにちは。今日は何をしましたか。 | こんにちは。 きょうは なにを しましたか。 | Hello. What did you do today?
> 友達と昼ごはんを食べました。 | ともだちと ひるごはんを たべました。 | I had lunch with a friend.
いいですね。何を食べましたか。 | いいですね。 なにを たべましたか。 | That is nice. What did you eat?
> ラーメンを食べました。とてもおいしかったです。 | ラーメンを たべました。 とても おいしかったです。 | I ate ramen. It was very good.
私もラーメンが好きです。明日は何をしますか。 | わたしも ラーメンが すきです。 あしたは なにを しますか。 | I like ramen too. What are you doing tomorrow?
> 明日は仕事です。週末は何をしますか。 | あしたは しごとです。 しゅうまつは なにを しますか。 | Tomorrow I work. What are you doing at the weekend?
家で本を読みます。 | いえで ほんを よみます。 | I will read a book at home.
> いいですね。 | いいですね。 | That sounds nice.`),
  ];
  const api = { TOPICS, BY_ID: new Map(TOPICS.map(t => [t.id, t])) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KanaTopics = api;
})(typeof window !== 'undefined' ? window : globalThis);
