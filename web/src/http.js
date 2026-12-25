/** Replies shared by the worker's parts. */
export const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Robots-Tag': 'noindex, nofollow',
};
export class Problem extends Error { constructor(status, message) { super(message); this.status = status; } }
export const reply = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { ...HEADERS, 'Cache-Control': 'no-store', ...extra } });
