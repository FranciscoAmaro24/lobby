/** Watashiwa together: a Durable Object every open game is connected to. It passes on where everyone is (on a ride only if
 *  their own save has it open), and when two walk into each other it runs a race between them (race.js) and keeps the result.
 *  Only the worker can reach it, so it trusts what the worker says about who is connecting. Fights live in memory: a fight
 *  lasts a minute or so, and if the object is ever lost in the middle, the pages give up on it by themselves. */
import * as Race from './race.js';
import Rides from '../../watashiwa/rides.js';
import Loot from '../../watashiwa/loot.js';

const QUIET = 3, MAX_OPEN = 60, MAX_EACH = 4, NEAR = 1.2, AGAIN = 15_000, FAR = 1000;
/** What someone may be seen with, from the value of their saved watashiwa.v1: the rides open to them, and what they wear. */
export function look(value) {
  let save = null; try { save = JSON.parse(value); } catch { /* none, or broken: on foot, in their own clothes */ }
  if (!save || typeof save !== 'object') save = {};
  return { rides: Rides.open(save), worn: Loot.wearable(save) };
}
const number = (v, most) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= most ? Math.round(v * 100) / 100 : null);

export class Play {
  /** How long things take, in milliseconds; the tests shorten them. */
  static timing = { gap: 1200, head: Race.HEAD_START, seconds: Race.SECONDS * 1000 };
  constructor(state, env) {
    this.state = state; this.env = env;
    this.fights = new Map(); // tab -> fight, for both players' tabs
    this.reading = new Set(); // the tabs whose save is being read again
    this.recent = new Map(); // 'tab tab' -> when their last fight ended
    if (typeof WebSocketRequestResponsePair !== 'undefined') state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/leave') {
      const name = await request.text();
      for (const s of this.state.getWebSockets()) if (this.me(s)?.name === name) { this.gone(s); try { s.close(1008, 'account deleted'); } catch { /* already closed */ } }
      return new Response('ok');
    }
    const open = this.state.getWebSockets(), who = JSON.parse(decodeURIComponent(request.headers.get('X-Player')));
    if (open.length >= MAX_OPEN || open.filter(s => this.me(s)?.name === who.name).length >= MAX_EACH) return new Response('too many open games', { status: 429 });
    const { 0: client, 1: server } = new WebSocketPair(), tab = crypto.randomUUID().slice(0, 8);
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ tab, name: who.name, id: who.id, rides: who.rides, worn: who.worn || {}, at: null, busy: false });
    server.send(JSON.stringify({ you: { tab, name: who.name }, here: open.map(s => this.me(s)).filter(m => m?.at).map(m => this.moved(m)) }));
    return new Response(null, { status: 101, webSocket: client });
  }
  me(s) { try { return s.deserializeAttachment(); } catch { return null; } }
  moved(m) { return { tab: m.tab, name: m.name, ...m.at, ...(Object.keys(m.worn || {}).length ? { worn: m.worn } : {}) }; }
  send(s, data) { try { s.send(JSON.stringify(data)); } catch { /* it is closing */ } }
  others(socket, data) { for (const s of this.state.getWebSockets()) if (s !== socket) this.send(s, data); }

  webSocketMessage(socket, text) {
    let said;
    try { said = typeof text === 'string' && text.length < 400 && JSON.parse(text); } catch { return; }
    if (!said || typeof said !== 'object') return;
    const me = this.me(socket);
    if (!me) return;
    if (typeof said.busy === 'boolean') { socket.serializeAttachment({ ...me, busy: said.busy }); return; }
    if (said.answer && typeof said.answer === 'object') return this.answer(socket, me, said.answer);
    // The page could not take the fight (it met an enemy at the same moment): off, with no winner.
    if (said.decline === true) { const fight = this.fights.get(me.tab); if (fight) this.end(fight, null, 'busy'); return; }
    if (said.dressed === true) return this.dressed(socket, me);
    if (!said.at || typeof said.at !== 'object') return;
    const a = said.at, x = number(a.x, FAR), z = number(a.z, FAR), yaw = number(a.yaw, 1e4), air = number(a.air, 10);
    if (x === null || z === null || yaw === null || air === null) return;
    const at = { x, z, yaw, air, ride: me.rides.includes(a.ride) ? a.ride : 'walk', moving: a.moving === true };
    const now = { ...me, at };
    socket.serializeAttachment(now);
    this.others(socket, { moved: this.moved(now) });
    this.bump(socket, now);
  }
  /** Their save has changed: what they wear and may ride is read from it again, one reading at a time for each page. */
  async dressed(socket, me) {
    if (this.reading.has(me.tab)) return;
    this.reading.add(me.tab);
    try {
      const row = await this.env.DB.prepare(`SELECT value FROM progress WHERE user_id = ? AND key = 'watashiwa.v1'`).bind(me.id).first();
      const now = { ...this.me(socket), ...look(row?.value) }; // they may have moved meanwhile
      socket.serializeAttachment(now);
      if (now.at) this.others(socket, { moved: this.moved(now) });
    } catch { /* seen as before */ } finally { this.reading.delete(me.tab); }
  }
  /** Two people walking into each other, both on the ground and free, start a race (not twice in a row too soon). */
  bump(socket, me) {
    if (me.busy || me.at.air > 0.3 || this.fights.has(me.tab)) return;
    for (const s of this.state.getWebSockets()) {
      const o = s === socket ? null : this.me(s);
      if (!o?.at || o.busy || o.name === me.name || o.at.air > 0.3 || this.fights.has(o.tab)) continue;
      if (Math.hypot(o.at.x - me.at.x, o.at.z - me.at.z) > NEAR) continue;
      if (Date.now() - (this.recent.get([me.tab, o.tab].sort().join(' ')) || 0) < AGAIN) continue;
      return this.start([socket, me], [s, o]);
    }
  }
  async start(...pair) {
    const fight = { pair, timer: null, over: false };
    for (const [, p] of pair) this.fights.set(p.tab, fight);
    const kana = await Promise.all(pair.map(([, p]) => this.env.DB.prepare(`SELECT value FROM progress WHERE user_id = ? AND key = 'kana-trainer.v1'`).bind(p.id).first()
      .then(r => { try { return JSON.parse(r?.value); } catch { return null; } }).catch(() => null)));
    if (fight.over) return; // one of them left while the progress was read
    fight.race = Race.start({ name: pair[0][1].name, kana: kana[0] }, { name: pair[1][1].name, kana: kana[1] });
    for (const [s, p] of pair) {
      const other = pair.find(([, o]) => o !== p)[1];
      this.send(s, { fight: { against: other.name, tab: other.tab, first: fight.race.first === p.name } });
    }
    this.later(fight, Play.timing.gap, () => this.next(fight));
  }
  later(fight, ms, f) { clearTimeout(fight.timer); fight.timer = ms > 0 ? setTimeout(f, ms) : (f(), null); }
  next(fight) {
    if (fight.over) return;
    const q = Race.ask(fight.race), shown = Race.shown(q);
    for (const [s, p] of fight.pair) {
      if (p.name === fight.race.first) this.send(s, { ask: shown });
      else setTimeout(() => { if (!fight.over && fight.race.q === q && !q.done) this.send(s, { ask: shown }); }, Play.timing.head);
    }
    fight.timer = setTimeout(() => { if (Race.timeUp(fight.race, q.n)) this.result(fight, null, true); }, Play.timing.head + Play.timing.seconds);
  }
  answer(socket, me, said) {
    const fight = this.fights.get(me.tab);
    if (!fight?.race || fight.over || !Number.isInteger(said.n) || typeof said.reading !== 'string') return;
    const r = Race.answer(fight.race, me.name, said.n, said.reading);
    fight.quiet = 0;
    if (r.done) this.result(fight, r.by);
    else if (fight.race.q?.out.has(me.name) && fight.race.q.n === said.n) this.send(socket, { out: { n: said.n } });
  }
  /** A question is over. Questions nobody answered, QUIET in a row, end the fight: both have gone away from it. */
  result(fight, by, unanswered = false) {
    clearTimeout(fight.timer);
    fight.quiet = unanswered ? (fight.quiet || 0) + 1 : 0;
    const q = fight.race.q;
    for (const [s] of fight.pair) this.send(s, { result: { n: q.n, text: q.text, by, answer: q.answer, health: { ...fight.race.health } } });
    const winner = Race.winner(fight.race);
    if (winner) return this.end(fight, winner, 'won');
    if (fight.quiet >= QUIET) return this.end(fight, null, 'quiet');
    this.later(fight, Play.timing.gap, () => this.next(fight));
  }
  end(fight, winner, why) {
    if (fight.over) return;
    fight.over = true; clearTimeout(fight.timer);
    const w = winner && fight.pair.find(([, p]) => p.name === winner), l = winner && fight.pair.find(([, p]) => p.name !== winner);
    for (const [s, p] of fight.pair) { this.fights.delete(p.tab); this.send(s, { over: { winner: w ? w[1].name : null, loser: l ? l[1].name : null, why } }); }
    this.recent.set(fight.pair.map(([, p]) => p.tab).sort().join(' '), Date.now());
    if (fight.race && w) return this.env.DB.prepare('INSERT INTO duels (winner_id, loser_id, why, at) VALUES (?, ?, ?, ?)').bind(w[1].id, l[1].id, why, Date.now()).run().catch(e => console.error(e));
  }
  /** Someone's game closed: they are gone from everyone's world, and lose a fight they were in. */
  gone(socket) {
    const me = this.me(socket);
    if (!me) return;
    const fight = this.fights.get(me.tab);
    if (fight) this.end(fight, fight.pair.find(([, p]) => p.tab !== me.tab)[1].name, 'left');
    this.others(socket, { left: { tab: me.tab } });
  }
  webSocketClose(socket) { this.gone(socket); try { socket.close(); } catch { /* already closed */ } }
  webSocketError(socket) { this.gone(socket); }
}
