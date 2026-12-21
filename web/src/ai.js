/** What to tell someone when Workers AI refuses. The details stay in the log. */
import { Problem } from './http.js';

export const usedUp = e => /\b(4006|3036)\b|free allocation/i.test(e?.message);
export function aiProblem(e) {
  console.error(e);
  return usedUp(e) ? new Problem(429, 'The free listening and talking for today is used up. It starts again at midnight UTC.')
    : new Problem(503, 'This is not working right now. Try again in a moment.');
}
