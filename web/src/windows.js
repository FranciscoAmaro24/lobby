/** The lobby is for Linux, Macs and phones. A computer with Windows gets a middle finger, whatever it asks for. */
import { HEADERS } from './http.js';

export const FINGER = '🖕';
/** Going by what the browser says it runs on, so someone who makes theirs say something else gets in. */
export const onWindows = request => /\bWindows\b/i.test(`${request.headers.get('Sec-CH-UA-Platform') || ''} ${request.headers.get('User-Agent') || ''}`);
export const refuseWindows = isApi => (isApi
  ? Response.json({ error: FINGER }, { status: 403, headers: { ...HEADERS, 'Cache-Control': 'no-store' } })
  : new Response(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${FINGER}</title><body style="margin:0;height:100vh;display:grid;place-items:center;font-size:60vmin;line-height:1">${FINGER}</body></html>`,
    { status: 403, headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }));
