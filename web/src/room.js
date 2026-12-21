/** The people in the notebook right now: a Durable Object that every open notebook is connected to. It passes on saved notes and
 *  says who is where. It sleeps while nothing happens, and only the worker can reach it, so it trusts what the worker says. */
const NOTE_ID = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}$/, MAX_OPEN = 100, MAX_EACH = 10;

export class Room {
  constructor(state) {
    this.state = state;
    if (typeof WebSocketRequestResponsePair !== 'undefined') state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // answers without waking up
  }
  async fetch(request) {
    if (new URL(request.url).pathname === '/tell') { this.send(await request.text()); return new Response('ok'); }
    if (new URL(request.url).pathname === '/leave') {
      const name = await request.text();
      for (const s of this.state.getWebSockets()) if (s.deserializeAttachment()?.name === name) try { s.close(1008, 'account deleted'); } catch { /* already closed */ }
      return new Response('ok');
    }
    const open = this.state.getWebSockets(), name = decodeURIComponent(request.headers.get('X-User'));
    const own = open.filter(s => s.deserializeAttachment()?.name === name);
    if (open.length >= MAX_OPEN || own.length >= MAX_EACH) return new Response('too many open notebooks', { status: 429 });
    const { 0: client, 1: server } = new WebSocketPair(), tab = crypto.randomUUID().slice(0, 8);
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ tab, name, note: null, typing: false, at: null });
    server.send(JSON.stringify({ you: { tab, name } }));
    this.people();
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(socket, text) {
    let said;
    try { said = typeof text === 'string' && text.length < 300 && JSON.parse(text); } catch { return; }
    if (!said || typeof said !== 'object') return;
    const me = socket.deserializeAttachment(), whole = n => Number.isInteger(n) && n >= 0 && n < 1e7, note = typeof said.note === 'string' && NOTE_ID.test(said.note) ? said.note : null, typing = Boolean(note && said.typing === true);
    const at = note && Array.isArray(said.at) && said.at.length === 2 && said.at.every(whole) ? said.at : null; // [line, offset]
    const moved = String(me.at ?? null) !== String(at);
    if (me.note === note && me.typing === typing && !moved) return;
    socket.serializeAttachment({ ...me, note, typing, at });
    if (me.note !== note || me.typing !== typing) return this.people();
    // A cursor that only moved matters to the people in the same note.
    const news = JSON.stringify({ cursor: { tab: me.tab, at } });
    for (const s of this.state.getWebSockets()) if (s !== socket && s.deserializeAttachment()?.note === note) try { s.send(news); } catch { /* it is closing */ }
  }
  webSocketClose(socket) { try { socket.close(); } catch { /* already closed */ } this.people(socket); }
  webSocketError(socket) { this.people(socket); }
  send(text, except) { for (const s of this.state.getWebSockets()) if (s !== except) try { s.send(text); } catch { /* it is closing */ } }
  people(left) { this.send(JSON.stringify({ people: this.state.getWebSockets().filter(s => s !== left).map(s => s.deserializeAttachment()).filter(Boolean) }), left); }
}
