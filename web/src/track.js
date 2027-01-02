/** Dead Cert together: a Durable Object with one racecourse for everyone. It keeps the horses, the graves and everybody's
 *  carrots, also those for races alone, drinks and ads (purses.js), takes the bets, and says when a race starts and who cheered when. The race itself is not sent: the same
 *  horses, seed and cheers always give the same one, so each page runs it for itself, and this object does too, to pay out.
 *  It also passes on where those who walk around in 3D are, to each other only; that is not kept.
 *  Only the worker can reach it, so it trusts what the worker says about who is connecting. Everything is in its storage
 *  and it waits with alarms, so Cloudflare may put it to sleep, or lose it, in the middle of a race. */
import Race from '../../dead-cert/race.js';
import Season from '../../dead-cert/season.js';
import Clock from '../../dead-cert/clock.js';
import Words from '../../dead-cert/words.js';
import Prizes from '../../dead-cert/prizes.js';
import Toys from '../../dead-cert/toys.js';
import { Problem } from './http.js';
import { act, add, harry, seat } from './purses.js';

const MAX_OPEN = 60, MAX_EACH = 4, CLOSE = 30_000, SLACK = 300, FAR = 1000, DEEDS = 40; // DEEDS: from one person at once, and half as many a second after that
const whole = (n, least, most) => Number.isSafeInteger(n) && n >= least && n <= most;

const near = (n, most) => (typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= most ? Math.round(n * 100) / 100 : null);
/** Where someone says they are in the 3D place, or null if it makes no sense. In the cart, x is how far along it. */
function placeOf(a) {
  const at = { x: near(a?.x, FAR), z: near(a?.z, FAR), yaw: near(a?.yaw, 10), up: near(a?.up, 40) };
  return Object.values(at).includes(null) ? null : { ...at, moving: a.moving === true, cart: a.cart === true, ...(a.down === true ? { down: true } : {}) };
}

export class Track {
  /** The time; the tests have their own. */
  static now = () => Date.now();
  constructor(state) {
    this.state = state; this.planned = null; this.busy = new Map(); // tab -> { at, left }: how many more deeds of theirs are passed on just now
    if (typeof WebSocketRequestResponsePair !== 'undefined') state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    state.blockConcurrencyWhile(async () => {
      this.table = await state.storage.get('table');
      if (!this.table) { this.table = { season: Season.blank(crypto.getRandomValues(new Uint32Array(1))[0]), purses: {} }; this.deal(); }
      if (this.gift()) await this.keep();
    });
  }
  keep() { return this.state.storage.put('table', this.table); }
  /** What Harry was given (purses.js). A slip he can no longer pay is torn up. True if it was now. */
  gift() { const now = harry(this.table), id = this.table.harry; if (now && this.held(id) > this.table.purses[id].carrots) delete this.table.race.bets[id]; return now; }
  /** The next race: nobody has bet, and nobody is ready. */
  deal() {
    const { horses, graves, seed } = Season.next(this.table.season);
    this.table.race = { bets: {}, ready: {}, closes: null, started: null, cheers: [], prices: Race.prices(horses, graves, seed) };
    this.planned = null;
  }
  plan(more = []) { const { horses, graves, seed } = Season.next(this.table.season); return Clock.plan(horses, graves, seed, [...this.table.race.cheers, ...more]); }
  elapsed() { return (Track.now() - this.table.race.started) / 1000; }

  // ---------- who is here ----------
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/purse') return this.purse(await request.json());
    if (pathname === '/leave') {
      const name = await request.text();
      for (const s of this.state.getWebSockets()) if (this.me(s)?.name === name) try { this.away(s); s.close(1008, 'account deleted'); } catch { /* already closed */ }
      for (const [id, p] of Object.entries(this.table.purses)) if (p.name === name) { delete this.table.purses[id]; delete this.table.race.bets[id]; delete this.table.race.ready[id]; }
      await this.keep(); this.everyone(this.players());
      return new Response('ok');
    }
    const open = this.state.getWebSockets(), who = JSON.parse(decodeURIComponent(request.headers.get('X-Player')));
    if (open.length >= MAX_OPEN || open.filter(s => this.me(s)?.id === who.id).length >= MAX_EACH) return new Response('too many open games', { status: 429 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.state.acceptWebSocket(server); server.serializeAttachment({ id: who.id, name: who.name, flowers: 0, tab: crypto.randomUUID().slice(0, 8), at: null });
    seat(this.table.purses, who); this.gift();
    await this.keep();
    this.send(server, { you: who.id, ...this.card() });
    this.everyone(this.players(), server);
    return new Response(null, { status: 101, webSocket: client });
  }
  /** Someone's carrots, asked for by the worker: people is them, and whoever they give some to. */
  async purse({ people, all, ...what }) {
    const { purses } = this.table, known = people.every(p => purses[p.id]?.joined), [mine, to] = people.map(p => seat(purses, p)), { id } = people[0], given = this.gift();
    let status = 200, answer;
    try { answer = act(mine, what, { held: this.held(id), now: Track.now(), to }); } catch (e) { if (!(e instanceof Problem)) throw e; status = e.status; answer = { error: e.message }; }
    // Races alone were already run, so they are never refused. A slip here that can no longer be paid is torn up instead.
    if (this.held(id) > mine.carrots) delete this.table.race.bets[id];
    if (all && status === 200) answer.purses = Object.fromEntries(Object.entries(purses).filter(([, p]) => p.joined).map(([who, p]) => [who, { carrots: p.carrots, ...(p.cucumbers ? { cucumbers: p.cucumbers } : {}) }]));
    if (what.act !== 'look' || !known || given) await this.keep();
    if (what.act !== 'look') this.everyone(this.players());
    return Response.json(answer, { status });
  }
  /** What someone has on the next race. It leaves the purse only when the race starts. */
  held(id) { const { race } = this.table; return race.started === null ? (race.bets[id] || []).reduce((sum, b) => sum + b.stake, 0) : 0; }
  me(s) { try { return s.deserializeAttachment(); } catch { return null; } }
  send(s, data) { try { s.send(JSON.stringify(data)); } catch { /* it is closing */ } }
  everyone(data, but) { for (const s of this.state.getWebSockets()) if (s !== but) this.send(s, data); }
  here(but) { return new Set(this.state.getWebSockets().filter(s => s !== but).map(s => this.me(s)?.id).filter(id => this.table.purses[id])); }

  // ---------- walking around in 3D ----------
  /** Only those in the 3D place hear of the others there: the rest do not pay for it. */
  walkers(data, but) { for (const s of this.state.getWebSockets()) if (s !== but && this.me(s)?.at) this.send(s, data); }
  seen({ tab, name, at, worn }) { return { tab, name, ...at, worn: worn || {} }; }
  /** Something done with a tool or a thing (dead-cert/toys.js): passed on to those in the 3D place, or to the one it was done to. Nothing is kept. */
  deed(socket, me, said) {
    const deed = Toys.clean(said); if (!me.at || !deed) return;
    const now = Track.now(), b = this.busy.get(me.tab) || { at: now, left: DEEDS }; b.left = Math.min(DEEDS, b.left + (now - b.at) / 1000 * DEEDS / 2); b.at = now; this.busy.set(me.tab, b); if (b.left < 1) return; b.left--;
    const did = { ...deed, by: me.tab };
    if (deed.hit) { for (const s of this.state.getWebSockets()) if (s !== socket && this.me(s)?.at && this.me(s).tab === deed.hit.to) this.send(s, { did }); } else this.walkers({ did }, socket);
  }
  /** worn: what they have on, sent when it changes. */
  walk(socket, me, said, worn) {
    if (said === null) return this.away(socket);
    const at = placeOf(said); if (!at) return;
    if (!me.at) this.send(socket, { tab: me.tab, walkers: this.state.getWebSockets().filter(s => s !== socket).map(s => this.me(s)).filter(m => m?.at).map(this.seen) });
    const now = { ...me, at, worn: worn === undefined ? me.worn : Prizes.wearable(worn) }; socket.serializeAttachment(now); this.walkers({ moved: this.seen(now) }, socket);
  }
  away(socket) {
    const me = this.me(socket); if (!me?.at) return;
    socket.serializeAttachment({ ...me, at: null }); this.walkers({ left: me.tab }, socket); this.busy.delete(me.tab);
  }

  // ---------- what the pages are told ----------
  /** Everyone at the course, and whoever has left but bet on this race; the richest first. */
  players(but) {
    const { purses, race } = this.table, here = this.here(but);
    const players = Object.entries(purses).filter(([id]) => here.has(id) || race.bets[id]?.length)
      .map(([id, p]) => ({ id, name: p.name, carrots: p.carrots, best: p.best, begged: p.begged, ...(p.cucumbers ? { cucumbers: p.cucumbers } : {}), here: here.has(id), ready: !!race.ready[id], bets: race.bets[id] || [] }));
    return { players: players.sort((a, b) => b.carrots - a.carrots), closes: race.closes === null ? null : Math.max(0, race.closes - Track.now()) };
  }
  card() {
    const { season, race } = this.table, { seed, races, graves, heirs, fallen, hall } = season;
    return { card: { season: { seed, races, graves, heirs, fallen, hall }, prices: race.prices, running: race.started === null ? null : { elapsed: this.elapsed(), cheers: race.cheers } }, ...this.players() };
  }

  // ---------- what the pages say ----------
  async webSocketMessage(socket, text) {
    let said; try { said = typeof text === 'string' && text.length < 2000 && JSON.parse(text); } catch { return; }
    const me = this.me(socket), purse = this.table.purses[me?.id], { race } = this.table;
    if (!said || typeof said !== 'object' || !purse) return;
    if (said.at !== undefined) return this.walk(socket, me, said.at, said.worn);
    if (said.do !== undefined) return this.deed(socket, me, said.do);
    if (said.wave === true) { if (me.at) this.walkers({ wave: me.tab }, socket); return; }
    if (race.started !== null) {
      if (said.cheer === true) return this.cheer(me);
      if (said.flower === true && me.flowers < 40) { socket.serializeAttachment({ ...me, flowers: me.flowers + 1 }); this.everyone({ flower: true }, socket); }
      return;
    }
    if (Array.isArray(said.bets)) {
      const bets = this.slip(said.bets, purse.carrots);
      if (bets) race.bets[me.id] = bets;
    } else if (typeof said.ready === 'boolean') {
      if (said.ready) race.ready[me.id] = true; else delete race.ready[me.id];
      if (await this.settleReady()) return;
    } else if (said.beg === true && purse.carrots < Season.LEAST && !race.bets[me.id]?.length) { purse.carrots += Season.GIFT; purse.begged++; } else return;
    await this.keep(); this.everyone(this.players());
  }
  /** Bets as they are kept, at the prices here, or null if there is anything wrong with them. */
  slip(said, carrots) {
    const bets = [], seen = new Set(); let total = 0;
    if (said.length > 18) return null;
    for (const b of said) {
      const pays = whole(b?.i, 0, 5) && Race.KINDS.includes(b.kind) && this.table.race.prices[b.i][b.kind];
      if (!pays || !whole(b.stake, 1, carrots) || seen.has(`${b.i} ${b.kind}`)) return null;
      seen.add(`${b.i} ${b.kind}`); total += b.stake; bets.push({ i: b.i, kind: b.kind, stake: b.stake, pays });
    }
    return total <= carrots ? bets : null;
  }
  /** Everyone ready: off they go. The first one ready starts the clock for the others. True if the race has started. */
  async settleReady(but) {
    const { race } = this.table, here = [...this.here(but)], ready = here.filter(id => race.ready[id]).length;
    for (const id of Object.keys(race.ready)) if (!here.includes(id)) delete race.ready[id];
    if (ready && ready === here.length) { await this.start(but); return true; }
    if (!ready) { race.closes = null; await this.state.storage.deleteAlarm(); } else if (race.closes === null) { race.closes = Track.now() + CLOSE; await this.state.storage.setAlarm(race.closes); }
    return false;
  }
  async start(but) {
    const { race, purses } = this.table;
    race.started = Track.now(); race.closes = null;
    for (const [id, bets] of Object.entries(race.bets)) if (purses[id]) purses[id].carrots -= bets.reduce((sum, b) => sum + b.stake, 0);
    for (const s of this.state.getWebSockets()) { const me = this.me(s); if (me) s.serializeAttachment({ ...me, flowers: 0 }); }
    this.planned = this.plan();
    await this.keep(); await this.wake();
    this.everyone({ off: true, ...this.players(but) });
  }
  wake() { return this.state.storage.setAlarm(this.table.race.started + this.planned.seconds * 1000 + SLACK); }
  async cheer(me) {
    const { race } = this.table, i = Clock.favourite(race.bets[me.id] || []);
    if (i < 0 || race.cheers.filter(c => c.by === me.id).length >= Race.CHEERS) return;
    this.planned ||= this.plan();
    // A little ahead, so it has reached every page by the time it counts.
    const cheer = { step: Clock.stepAt(this.planned, this.elapsed()) + Clock.SOON, i, by: me.id, name: me.name }, after = this.plan([cheer]);
    if (cheer.step >= this.planned.steps || after.refused.includes(cheer)) return;
    race.cheers.push(cheer); this.planned = after;
    await this.keep(); await this.wake();
    this.everyone({ cheer });
  }

  async alarm() {
    const { race } = this.table;
    if (race.started === null) {
      if (race.closes === null) return;
      if (Track.now() < race.closes) return this.state.storage.setAlarm(race.closes);
      return this.start();
    }
    this.planned ||= this.plan();
    if (this.elapsed() < this.planned.seconds) return this.wake();
    return this.end();
  }
  /** Pays out, buries the dead, and puts up the next card. */
  async end() {
    const { season, purses, race } = this.table, { horses, seed } = Season.next(season), { order, deaths } = this.planned, books = {}, elapsed = this.elapsed();
    for (const [id, bets] of Object.entries(race.bets)) {
      if (!purses[id] || !bets.length) continue;
      const settled = Race.settle(bets, order, deaths), back = settled.reduce((sum, b) => sum + b.back, 0);
      add(purses[id], back);
      books[id] = { name: purses[id].name, settled, back, staked: bets.reduce((sum, b) => sum + b.stake, 0) };
    }
    Season.end(season, horses, order, deaths, { into: Clock.into(Words, seed), epitaph: (h, how) => Clock.epitaph(Words, season.fallen, seed, h, how) });
    this.deal();
    await this.keep();
    this.everyone({ over: { seed, elapsed, order, deaths, books }, ...this.card() });
  }

  async webSocketClose(socket) {
    this.away(socket);
    try { socket.close(); } catch { /* already closed */ }
    if (this.table.race.started === null && await this.settleReady(socket)) return;
    await this.keep(); this.everyone(this.players(socket), socket);
  }
  webSocketError(socket) { return this.webSocketClose(socket); }
}
