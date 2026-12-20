/* Question engine: no DOM, no storage. Runs in the browser (window.Engine) and in Node (require).
   Every value is an exact fraction {n, d}, so answers never suffer floating-point error. */
(function (root) {
  'use strict';

  const OPS = ['add', 'sub', 'mul', 'div'];
  const TOPICS = ['percent', 'trading', 'sequence'];
  const TYPES = ['integer', 'decimal', 'fraction'];
  const SYMBOL = { add: '+', sub: '−', mul: '×', div: '÷' };

  // ---------- exact fractions ----------
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  function frac(n, d = 1) {
    if (d === 0) throw new RangeError('zero denominator');
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d) || 1;
    return { n: n / g || 0, d: d / g };
  }
  const plus = (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
  const minus = (a, b) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
  const times = (a, b) => frac(a.n * b.n, a.d * b.d);
  const over = (a, b) => frac(a.n * b.d, a.d * b.n);
  const APPLY = { add: plus, sub: minus, mul: times, div: over };
  const equal = (a, b) => a.n === b.n && a.d === b.d;
  const compare = (a, b) => a.n * b.d - b.n * a.d;

  // ---------- formatting and parsing ----------
  /** Decimal places needed to write f exactly, or -1 if it never terminates. */
  function places(f) {
    for (let k = 0, p = 1; k <= 9; k++, p *= 10) if (p % f.d === 0) return k;
    return -1;
  }
  const group = s => (s.length > 4 ? s.replace(/\B(?=(\d{3})+$)/g, ',') : s);
  function format(f, kind = 'decimal', minPlaces = 0) {
    const sign = f.n < 0 ? '−' : '';
    const n = Math.abs(f.n);
    const dp = places(f);
    if (kind === 'fraction' || dp < 0) return sign + (f.d === 1 ? group(String(n)) : `${n}/${f.d}`);
    const k = Math.max(dp, minPlaces);
    const digits = String(n * (10 ** k / f.d)).padStart(k + 1, '0');
    const whole = group(digits.slice(0, digits.length - k));
    return sign + whole + (k ? '.' + digits.slice(-k) : '');
  }

  /** Every sensible reading of typed text. "1,250" may be 1250 or 1.25, so both are returned. */
  function parse(text) {
    const s = String(text).trim().replace(/[−–]/g, '-').replace(/[\s%$€£]/g, '');
    const asFraction = /^(-?\d{1,9})\/(\d{1,9})$/.exec(s);
    if (asFraction) return +asFraction[2] ? [frac(+asFraction[1], +asFraction[2])] : [];
    const readings = new Set();
    if (/^-?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s)) readings.add(s.replace(/,/g, ''));
    if (!/,.*,/.test(s)) readings.add(s.replace(',', '.'));
    const out = [];
    for (const r of readings) {
      const m = /^(-?)(\d{0,10})(?:\.(\d{0,5}))?$/.exec(r);
      if (!m || !(m[2] || m[3])) continue;
      const dec = m[3] || '';
      out.push(frac((m[1] ? -1 : 1) * Number((m[2] || '') + dec), 10 ** dec.length));
    }
    return out;
  }
  const isCorrect = (text, answer) => parse(text).some(v => equal(v, answer));

  // ---------- random helpers (rng is injectable, for tests) ----------
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = (rng, list) => list[Math.floor(rng() * list.length)];
  function shuffle(rng, list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = int(rng, 0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------- operand ranges ----------
  // Medium matches the widely used arithmetic-sprint ranges: 2-100 for + and −, 2-12 × 2-100 for × and ÷.
  function sumPair(rng, level) {
    if (level === 'easy') return [int(rng, 2, 50), int(rng, 2, 50)];
    if (level === 'medium') return [int(rng, 2, 100), int(rng, 2, 100)];
    return shuffle(rng, [int(rng, 100, 999), int(rng, 12, 999)]);
  }
  function productPair(rng, level) {
    if (level === 'easy') return [int(rng, 2, 12), int(rng, 2, 12)];
    if (level === 'medium') return shuffle(rng, [int(rng, 2, 12), int(rng, 2, 100)]);
    return rng() < 0.5 ? [int(rng, 12, 99), int(rng, 12, 99)] : shuffle(rng, [int(rng, 3, 12), int(rng, 100, 999)]);
  }

  // ---------- worked shortcuts ----------
  /** Nearest round number by leading digit: 38 -> 40, 356 -> 400. */
  function roundOff(n) {
    const p = 10 ** (String(Math.abs(n)).length - 1);
    return Math.round(n / p) * p;
  }
  function sumShortcut(op, a, b, show) {
    const r = roundOff(b), rest = b - r;
    if (!rest || Math.abs(b) < 10) return '';
    const s = op === 'add' ? 1 : -1;
    const mid = a + s * r;
    const back = s * rest;
    return `${show(a)} ${SYMBOL[op]} ${show(r)} = ${show(mid)}, then ${back < 0 ? '−' : '+'} ${show(Math.abs(back))} = ${show(mid + back)}`;
  }
  function productShortcut(x, y) {
    const [small, big] = x < y ? [x, y] : [y, x];
    const show = n => format(frac(n));
    if (small === 25 || big === 25) {
      const o = small === 25 ? big : small;
      return `${show(o)} × 100 ÷ 4 = ${show(o * 25)}`;
    }
    const r = roundOff(big), rest = big - r;
    if (!rest || big < 13) return '';
    return `${small} × ${show(r)} = ${show(small * r)}, then ${rest < 0 ? '−' : '+'} ${small} × ${Math.abs(rest)} (${show(small * Math.abs(rest))}) = ${show(x * y)}`;
  }
  function quotientShortcut(divisor, quotient) {
    const show = n => format(frac(n));
    const total = divisor * quotient;
    if (quotient < 13) return `${show(divisor)} × ${show(quotient)} = ${show(total)}`;
    const p = 10 ** (String(quotient).length - 1);
    const head = Math.floor(quotient / p) * p, tail = quotient - head;
    if (!tail) return `${show(divisor)} × ${show(quotient)} = ${show(total)}`;
    return `${show(divisor)} × ${show(head)} = ${show(divisor * head)}, leaving ${show(divisor * tail)} = ${show(divisor)} × ${show(tail)}`;
  }

  // ---------- arithmetic ----------
  function integerTerms(rng, op, level) {
    if (op === 'add' || op === 'sub') {
      let [a, b] = sumPair(rng, level);
      if (op === 'sub') {
        const allowNegative = level !== 'easy' && rng() < 0.2;
        if (a < b && !allowNegative) [a, b] = [b, a];
      }
      return { x: frac(a), y: frac(b), how: sumShortcut(op, a, b, n => format(frac(n))) };
    }
    const [a, b] = productPair(rng, level);
    if (op === 'mul') return { x: frac(a), y: frac(b), how: productShortcut(a, b) };
    return { x: frac(a * b), y: frac(a), how: quotientShortcut(a, b) };
  }

  function decimalTerms(rng, op, level) {
    const scales = level === 'easy' ? [10] : [10, 100];
    if (op === 'add' || op === 'sub') {
      const common = pick(rng, scales);
      let [a, b] = sumPair(rng, level === 'easy' ? 'medium' : 'hard');
      if (level === 'medium' && rng() < 0.3) b = Math.max(1, Math.round(b / common)) * common;
      if (op === 'sub' && a < b) [a, b] = [b, a];
      return { x: frac(a, common), y: frac(b, common), how: sumShortcut(op, a, b, n => format(frac(n, common))) };
    }
    const [a, b] = productPair(rng, level);
    const [s1, s2] = shuffle(rng, [pick(rng, scales), level === 'easy' ? 1 : pick(rng, [1, 10])]);
    const show = n => format(frac(n));
    if (op === 'mul') {
      const x = frac(a, s1), y = frac(b, s2);
      return { x, y, how: `Ignore the points: ${a} × ${b} = ${show(a * b)}, then divide by ${show(s1 * s2)}` };
    }
    const x = frac(a * b, s1 * s2), y = frac(a, s1);
    const up = 10 ** Math.max(1, places(x), places(y));
    return { x, y, how: `Multiply both by ${show(up)}: ${show(x.n * up / x.d)} ÷ ${show(y.n * up / y.d)}` };
  }

  function fractionTerms(rng, op, level) {
    const top = { easy: 6, medium: 10, hard: 15 }[level];
    const one = () => { const d = int(rng, 2, top); return frac(int(rng, 1, d - 1), d); };
    let x = one(), y = one();
    if (op === 'sub') {
      while (equal(x, y)) y = one();
      if (compare(x, y) < 0) [x, y] = [y, x];
    }
    let how;
    if (op === 'mul') how = 'Cancel across the diagonal first, then multiply tops and bottoms';
    else if (op === 'div') how = `Flip the second and multiply: ${format(x, 'fraction')} × ${y.d}/${y.n}`;
    else {
      const common = x.d * y.d / gcd(x.d, y.d);
      how = `Over ${common}: ${x.n * common / x.d}/${common} ${SYMBOL[op]} ${y.n * common / y.d}/${common}`;
    }
    return { x, y, how };
  }

  const TERMS = { integer: integerTerms, decimal: decimalTerms, fraction: fractionTerms };
  const UNDO = {
    add: { x: ['z', '−', 'y'], y: ['z', '−', 'x'] },
    sub: { x: ['z', '+', 'y'], y: ['x', '−', 'z'] },
    mul: { x: ['z', '÷', 'y'], y: ['z', '÷', 'x'] },
    div: { x: ['z', '×', 'y'], y: ['x', '÷', 'z'] },
  };
  function arithmetic(rng, op, type, level, missing) {
    let t = TERMS[type](rng, op, level);
    while (type === 'decimal' && t.x.d === 1 && t.y.d === 1) t = TERMS[type](rng, op, level);
    t.z = APPLY[op](t.x, t.y);
    const str = k => format(t[k], type);
    if (missing && rng() < 1 / 3) {
      const hidden = pick(rng, ['x', 'y']);
      const [l, sym, r] = UNDO[op][hidden];
      const left = hidden === 'x' ? '?' : str('x'), right = hidden === 'y' ? '?' : str('y');
      return {
        prompt: `${left} ${SYMBOL[op]} ${right} = ${str('z')}`,
        answer: t[hidden], kind: type, how: `Rearrange: ? = ${str(l)} ${sym} ${str(r)}`,
      };
    }
    return { prompt: `${str('x')} ${SYMBOL[op]} ${str('y')}`, answer: t.z, kind: type, how: t.how };
  }

  // ---------- percentages ----------
  function percent(rng, level) {
    const rates = { easy: [10, 20, 25, 50], medium: [5, 10, 15, 20, 25, 30, 40, 60, 75], hard: [2.5, 4, 7, 12, 12.5, 15, 17.5, 18, 35, 45, 65] }[level];
    const p = pick(rng, rates);
    const rate = frac(p * 10, 1000);
    const base = int(rng, 2, level === 'easy' ? 20 : 60) * (level === 'hard' ? 8 : 20);
    const part = times(rate, frac(base));
    const tenth = format(frac(base, 10));
    const build = `10% of ${base} is ${tenth}; build ${p}% from that`;
    const form = int(rng, 0, 3);
    if (form === 0) return { prompt: `${p}% of ${base}`, answer: part, kind: 'decimal', how: build };
    if (form === 1) return { prompt: `${base} up ${p}%`, answer: plus(frac(base), part), kind: 'decimal', how: `${build}, then add it on` };
    if (form === 2) return { prompt: `${base} down ${p}%`, answer: minus(frac(base), part), kind: 'decimal', how: `${build}, then take it off` };
    return { prompt: `${format(part)} is what % of ${base}?`, answer: frac(p * 10, 10), kind: 'decimal', unit: '%', how: `1% of ${base} is ${format(frac(base, 100))}; divide by that` };
  }

  // ---------- trading-floor arithmetic ----------
  const price = f => format(f, 'decimal', 2);
  const TRADING = {
    pnl(rng, level) {
      const size = int(rng, 2, level === 'easy' ? 10 : 40) * (level === 'hard' ? 25 : 10);
      const entry = int(rng, 1000, 9000);
      const move = int(rng, 2, level === 'easy' ? 20 : 95) * pick(rng, [1, -1]);
      const buy = rng() < 0.5;
      const pnl = frac(size * move * (buy ? 1 : -1), 100);
      const a = price(frac(entry, 100)), b = price(frac(entry + move, 100));
      return {
        prompt: buy ? `Buy ${size} at ${a}, sell at ${b}. P&L?` : `Short ${size} at ${a}, cover at ${b}. P&L?`,
        answer: pnl, how: `Move is ${price(frac(Math.abs(move), 100))} ${pnl.n > 0 ? 'in your favour' : 'against you'}, times ${size}`,
      };
    },
    mid(rng, level) {
      const bid = int(rng, 1000, 9900), width = int(rng, 1, level === 'easy' ? 10 : 45) * (level === 'hard' ? 1 : 2);
      return {
        prompt: `Bid ${price(frac(bid, 100))}, ask ${price(frac(bid + width, 100))}. Mid?`,
        answer: frac(2 * bid + width, 200), how: `Width is ${price(frac(width, 100))}; add half of it to the bid`,
      };
    },
    ev(rng, level) {
      const p = int(rng, 1, level === 'hard' ? 19 : 9) * (level === 'hard' ? 5 : 10);
      const win = int(rng, 2, 20) * 5, lose = int(rng, 1, 15) * 5;
      const up = frac(p * win, 100), down = frac((100 - p) * lose, 100);
      return {
        prompt: `Win ${win} with probability ${p}%, otherwise lose ${lose}. Expected value?`,
        answer: minus(up, down), how: `${p}% × ${win} = ${format(up)}, minus ${100 - p}% × ${lose} = ${format(down)}`,
      };
    },
    breakeven(rng, level) {
      const total = pick(rng, level === 'easy' ? [10, 20, 100] : [20, 25, 40, 50, 100, 200]);
      const risk = int(rng, 1, total - 1);
      return {
        prompt: `Risk ${risk} to win ${total - risk}. Break-even win rate, in %?`,
        answer: frac(risk * 100, total), unit: '%', how: `Risk ÷ (risk + reward) = ${risk}/${total}`,
      };
    },
    odds(rng) {
      const [against, on] = pick(rng, [[1, 1], [3, 1], [4, 1], [7, 1], [9, 1], [19, 1], [3, 2], [7, 3], [1, 4], [5, 3], [13, 7], [1, 3], [17, 3], [24, 1]]);
      return {
        prompt: `Odds are ${against} to ${on} against. Implied probability, in %?`,
        answer: frac(on * 100, against + on), unit: '%', how: `${on} ÷ (${against} + ${on})`,
      };
    },
    bp(rng, level) {
      const bps = int(rng, 1, level === 'easy' ? 10 : 60), millions = int(rng, 1, level === 'easy' ? 5 : 20);
      return {
        prompt: `${bps} bp of ${millions} million?`,
        answer: frac(bps * millions * 100), how: `1 bp of 1 million is 100, so ${bps} × ${millions} × 100`,
      };
    },
    average(rng, level) {
      const [q1, q2] = pick(rng, level === 'easy' ? [[100, 100], [100, 300]] : [[100, 300], [200, 300], [100, 400], [300, 500], [300, 100], [400, 600]]);
      const p1 = int(rng, 20, 90), p2 = p1 + int(rng, 1, 12);
      return {
        prompt: `Buy ${q1} at ${p1} and ${q2} at ${p2}. Average price?`,
        answer: frac(q1 * p1 + q2 * p2, q1 + q2), how: `Start at ${p1} and move ${q2}/${q1 + q2} of the gap of ${p2 - p1}`,
      };
    },
    delta(rng, level) {
      const lots = int(rng, 2, level === 'easy' ? 10 : 60), d = int(rng, 1, level === 'hard' ? 99 : 19) * (level === 'hard' ? 1 : 5);
      return {
        prompt: `Long ${lots} calls, delta ${price(frac(d, 100))}, 100 shares per contract. How many shares to short to be delta-neutral?`,
        answer: frac(lots * d), how: `Each contract is ${d} shares of delta, so ${lots} × ${d}`,
      };
    },
  };
  const trading = (rng, level) => ({ kind: 'decimal', ...TRADING[pick(rng, Object.keys(TRADING))](rng, level) });

  // ---------- sequences ----------
  const SEQUENCES = {
    steady(rng) {
      const a = int(rng, -20, 60), step = int(rng, 3, 19) * pick(rng, [1, -1]);
      return { terms: i => a + step * i, how: `Each term changes by ${format(frac(step))}` };
    },
    growingGap(rng) {
      const a = int(rng, 1, 20), g = int(rng, 1, 9), k = int(rng, 1, 6);
      return { terms: i => a + g * i + k * i * (i - 1) / 2, how: `The gaps start at ${g} and grow by ${k}` };
    },
    geometric(rng) {
      const a = int(rng, 1, 7), r = pick(rng, [2, 3, -2]);
      return { terms: i => a * r ** i, how: `Each term is multiplied by ${format(frac(r))}` };
    },
    timesPlus(rng) {
      const a = int(rng, 1, 6), r = pick(rng, [2, 3]), c = int(rng, 1, 5) * pick(rng, [1, -1]);
      const terms = [a];
      for (let i = 1; i < 8; i++) terms.push(terms[i - 1] * r + c);
      return { terms: i => terms[i], how: `Multiply by ${r}, then ${c < 0 ? 'subtract' : 'add'} ${Math.abs(c)}` };
    },
    sumOfTwo(rng) {
      const t = [int(rng, 1, 9), int(rng, 1, 9)];
      for (let i = 2; i < 8; i++) t.push(t[i - 1] + t[i - 2]);
      return { terms: i => t[i], how: 'Each term is the sum of the two before it' };
    },
    powers(rng) {
      const e = pick(rng, [2, 2, 3]), s = int(rng, 1, 5), c = int(rng, -5, 9);
      return { terms: i => (i + s) ** e + c, how: `${e === 2 ? 'Squares' : 'Cubes'} from ${s}${c ? `, ${c < 0 ? 'minus' : 'plus'} ${Math.abs(c)}` : ''}` };
    },
    interleaved(rng) {
      const a = int(rng, 1, 30), p = int(rng, 2, 9), b = int(rng, 1, 30), q = -int(rng, 2, 9);
      return { length: 6, terms: i => (i % 2 ? b + q * (i - 1) / 2 : a + p * i / 2), how: `Two interleaved sequences: one +${p}, the other −${-q}` };
    },
  };
  const SEQUENCE_LEVEL = {
    easy: ['steady', 'geometric', 'sumOfTwo'],
    medium: ['steady', 'growingGap', 'geometric', 'sumOfTwo', 'powers'],
    hard: ['growingGap', 'timesPlus', 'sumOfTwo', 'powers', 'interleaved'],
  };
  function sequence(rng, level) {
    const s = SEQUENCES[pick(rng, SEQUENCE_LEVEL[level])](rng);
    const n = s.length || 5;
    const shown = Array.from({ length: n }, (_, i) => format(frac(s.terms(i))));
    return { prompt: `${shown.join(',  ')},  ?`, answer: frac(s.terms(n)), kind: 'integer', how: s.how };
  }

  // ---------- multiple choice ----------
  /** Plausible wrong answers. The correct one is equally likely to be the smallest, largest or any
      rank between, so "pick the middle option" does not work as a strategy. */
  function options(rng, q, count) {
    const v = q.answer;
    const candidates = [];
    if (q.kind === 'fraction' && v.d > 1) {
      for (const k of [1, 2, 3, 4, 5, 6]) candidates.push(frac(v.n + k, v.d), frac(v.n - k, v.d), frac(v.n, v.d + k));
      for (const k of [1, 2]) if (v.d > k + 1) candidates.push(frac(v.n, v.d - k));
    } else {
      let unit = frac(1, 10 ** Math.max(0, places(v)));
      while (Math.abs(v.n) * unit.d >= 200 * unit.n * v.d && places(v) === 0 && v.n % (unit.n * 10) === 0) unit = frac(unit.n * 10);
      for (const k of [1, 2, 3, 9, 10, 10, 11, 20, 30]) {
        const step = times(unit, frac(k));
        candidates.push(plus(v, step), minus(v, step));
      }
      if (q.kind === 'decimal' && v.d > 1) candidates.push(times(v, frac(10)), over(v, frac(10)));
      if (v.n < 0 || (q.signed && v.n)) candidates.push(frac(-v.n, v.d));
    }
    const seen = new Set([`${v.n}/${v.d}`]);
    const pool = shuffle(rng, candidates).filter(c => {
      const key = `${c.n}/${c.d}`;
      if (seen.has(key) || (v.n >= 0 && c.n < 0) || (v.n > 0 && c.n === 0)) return false;
      seen.add(key);
      return true;
    });
    const below = pool.filter(c => compare(c, v) < 0), above = pool.filter(c => compare(c, v) > 0);
    const wanted = int(rng, 0, count - 1);
    const low = Math.max(count - 1 - above.length, Math.min(wanted, below.length));
    const chosen = shuffle(rng, [v, ...below.slice(0, low), ...above.slice(0, count - 1 - low)]);
    const dp = q.kind === 'fraction' ? 0 : Math.max(...chosen.map(places));
    return chosen.map(value => ({ value, text: format(value, q.kind, dp) }));
  }

  // ---------- public API ----------
  /** Category keys a configuration can ask, e.g. "mul:decimal" or "trading". */
  function categories(cfg) {
    const out = [];
    for (const op of OPS) if (cfg.topics.includes(op)) for (const t of TYPES) if (cfg.types.includes(t)) out.push(`${op}:${t}`);
    for (const t of TOPICS) if (cfg.topics.includes(t)) out.push(t);
    return out;
  }
  function weighted(rng, keys, weights) {
    const w = keys.map(k => Math.max(0.01, (weights && weights[k]) || 1));
    let r = rng() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < keys.length; i++) if ((r -= w[i]) < 0) return keys[i];
    return keys[keys.length - 1];
  }
  function question(cfg, { rng = Math.random, weights } = {}) {
    const keys = categories(cfg);
    if (!keys.length) throw new Error('Nothing to ask: choose at least one topic');
    const cat = weighted(rng, keys, weights);
    const [topic, type] = cat.split(':');
    let q;
    if (topic === 'percent') q = percent(rng, cfg.level);
    else if (topic === 'trading') q = trading(rng, cfg.level);
    else if (topic === 'sequence') q = sequence(rng, cfg.level);
    else q = arithmetic(rng, topic, type, cfg.level, cfg.missing);
    q.cat = cat;
    q.signed = topic === 'trading';
    q.answerText = format(q.answer, q.kind);
    if (cfg.input === 'choice') q.options = options(rng, q, cfg.choices);
    return q;
  }

  /** How often to ask each category: more for high error rates and for being slow against your own average. */
  function weakSpotWeights(stats) {
    const rows = Object.entries(stats).filter(([, s]) => s.n >= 5);
    if (!rows.length) return {};
    const mean = rows.reduce((t, [, s]) => t + s.ms / s.n, 0) / rows.length || 1;
    return Object.fromEntries(rows.map(([k, s]) => {
      const miss = 1 - s.right / s.n, slow = Math.min(3, s.ms / s.n / mean);
      return [k, 0.5 + 4 * miss + slow];
    }));
  }

  // ---------- speed ----------
  function quantile(sorted, p) {
    const at = (sorted.length - 1) * p, i = Math.floor(at);
    return sorted[i] + (at - i) * ((sorted[i + 1] ?? sorted[i]) - sorted[i]);
  }
  /** Summary of answer times in ms, oldest first. Times have a long right tail, so the bell curve
      is fitted to their logarithms. `change` compares the last 30 answers with the 30 before. */
  function speed(times) {
    const n = times.length;
    if (!n) return null;
    const sorted = times.slice().sort((a, b) => a - b);
    const logs = times.map(t => Math.log(Math.max(1, t)));
    const mu = logs.reduce((a, b) => a + b, 0) / n;
    const sigma = n > 1 ? Math.sqrt(logs.reduce((a, l) => a + (l - mu) ** 2, 0) / (n - 1)) : 0;
    const mid = list => quantile(list.slice().sort((a, b) => a - b), 0.5);
    return {
      n, sorted, mu, sigma, median: quantile(sorted, 0.5), low: quantile(sorted, 0.1), high: quantile(sorted, 0.9),
      change: n >= 60 ? mid(times.slice(-30)) - mid(times.slice(-60, -30)) : null,
      within: ms => sorted.filter(t => t <= ms).length / n,
    };
  }
  /** Height of the fitted curve at t, as a share of answers per ms. */
  const logNormal = (t, { mu, sigma }) => (t > 0 && sigma > 0 ? Math.exp(-((Math.log(t) - mu) ** 2) / (2 * sigma * sigma)) / (t * sigma * Math.sqrt(2 * Math.PI)) : 0);

  /** Paces that tests imply for a question type: time allowed divided by questions. Not population data. */
  function paces(cat, level, typed) {
    const [topic, type] = cat.split(':');
    const out = [];
    if (!OPS.includes(topic)) return out;
    if (level === 'medium' && type === 'integer' && typed) out.push({ ms: 120000 / 55, label: 'sprint score of 55' });
    if (level === 'medium') out.push({ ms: 480000 / 80, label: '80 in 8' });
    if (level === 'hard' && type !== 'fraction') out.push({ ms: 600000 / 75, label: '75 in 10' });
    return out;
  }

  // ---------- times tables ----------
  /** Facts are "a×b" for a, b in 1..10. A fact keeps its last six attempts: time in ms if right, -1 if wrong. */
  const TABLE_GOAL = 2000;
  const tableKeys = () => { const k = []; for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) k.push(`${a}×${b}`); return k; };
  function tableFact(state, key) {
    const h = (state.facts && state.facts[key]) || [];
    const rights = h.filter(t => t > 0).slice(-5).sort((x, y) => x - y);
    return { tries: h.length, median: rights.length ? quantile(rights, 0.5) : null, missed: h.slice(-2).includes(-1) };
  }
  function tableRecord(state, key, ms) {
    const h = ((state.facts ||= {})[key] ||= []);
    h.push(ms === null ? -1 : Math.round(ms));
    if (h.length > 6) h.splice(0, h.length - 6);
  }
  /** How much to ask each fact: untried and missed facts most, then by how far over the goal it is. */
  function tableWeight(state, key) {
    const f = tableFact(state, key);
    if (f.median === null) return 4;
    // Cubed, so a fact twice the goal comes up about ten times as often as one under it.
    const r = f.median / TABLE_GOAL;
    return Math.min(8, Math.max(0.15, r ** 3)) + (f.missed ? 4 : 0) + (f.tries < 3 && r < 1 ? 0.5 : 0);
  }
  function tablePick(state, rng = Math.random, avoid = []) {
    const keys = tableKeys().filter(k => !avoid.includes(k));
    return weighted(rng, keys, Object.fromEntries(keys.map(k => [k, tableWeight(state, k)])));
  }
  /** The goal is met when every fact has been answered and the average of their medians is 2 s or less. */
  function tableSummary(state) {
    const medians = tableKeys().map(k => tableFact(state, k).median).filter(m => m !== null);
    const average = medians.length ? medians.reduce((a, b) => a + b, 0) / medians.length : null;
    return { tried: medians.length, average, under: medians.filter(m => m <= TABLE_GOAL).length,
      done: medians.length === 100 && average <= TABLE_GOAL };
  }

  const api = { TABLE_GOAL, tableKeys, tableFact, tableRecord, tablePick, tableSummary, speed, logNormal, paces, OPS, TOPICS, TYPES, SYMBOL, frac, equal, compare, format, parse, isCorrect, seeded, categories, question, options, weakSpotWeights, APPLY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
