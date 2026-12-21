/** Listens to what is said in Kana: a word from its list, or a phrase in a conversation. The recording is passed to Cloudflare's speech recognition and not kept. */
import Words from '../../kana-trainer/words.js';
import { aiProblem } from './ai.js';
import { Problem, reply } from './http.js';

const MODEL = '@cf/openai/whisper-large-v3-turbo';
// The browser sends bare samples: 16-bit, one channel, 16,000 a second. So the length in bytes is the length in time.
const RATE = 16_000, MIN = RATE * 2 * 0.1, MAX_WORD = RATE * 2 * 6, MAX_PHRASE = RATE * 2 * 16;

/** A WAV file with half a second of silence on each side; words that start at once are often misheard. */
function wav(samples) {
  const quiet = RATE, size = samples.length + quiet * 2, out = new Uint8Array(44 + size), view = new DataView(out.buffer);
  const text = (at, s) => { for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, 36 + size, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, size, true);
  out.set(samples, 44 + quiet);
  return out;
}
function base64(b) {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
/** The word among five others, in random order. This helps a lot with single words, and wrong words are still heard as themselves. */
function hint(word) {
  const list = [word], rest = Words.WORDS.filter(w => w !== word);
  while (list.length < 6) list.push(...rest.splice(Math.floor(Math.random() * rest.length), 1));
  return `単語: ${list.map(w => [Math.random(), w.id]).sort((a, b) => a[0] - b[0]).map(([, id]) => id).join('、')}。`;
}

export async function speech(request, ai, id) {
  if (request.method !== 'POST') throw new Problem(405, 'not allowed');
  const word = id === null ? null : Words.BY_ID.get(id), MAX = word ? MAX_WORD : MAX_PHRASE;
  if (word === undefined) throw new Problem(404, 'not found');
  if (Number(request.headers.get('Content-Length')) > MAX) throw new Problem(413, 'That recording is too long.');
  const samples = new Uint8Array(await request.arrayBuffer());
  if (samples.length > MAX) throw new Problem(413, 'That recording is too long.');
  if (samples.length < MIN || samples.length % 2) throw new Problem(400, 'That recording is too short.');
  let text;
  try {
    // vad_filter leaves out silence, for which the model otherwise makes up a sentence.
    ({ text } = await ai.run(MODEL, { audio: base64(wav(samples)), language: 'ja', vad_filter: true, ...(word ? { initial_prompt: hint(word) } : {}) }));
  } catch (e) {
    throw aiProblem(e);
  }
  if (!word) return reply({ heard: Words.phraseHeard(text) });
  const heard = Words.firstHeard(text);
  return reply({ heard, understood: Words.understood(word, heard) });
}
