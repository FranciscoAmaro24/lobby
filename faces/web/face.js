/* What a face is made of, and how to draw it. No DOM here, so node can test it.
   A face is a plain object of choices and small whole-number adjustments; draw() turns it into a tree
   [tag, attributes, ...children] that the page turns into SVG elements and the saver into text. */
(function (root) {
  'use strict';

  // ---------- palettes ----------
  const SKIN = ['#fde3cf', '#f6d0b1', '#eab68f', '#d99c6f', '#bf7f52', '#9c6240', '#7a4a30', '#563222'];
  const HAIR_COLORS = ['#1f1a17', '#3b2a20', '#61412b', '#8a5a34', '#b0612f', '#d9a95f', '#efdba6', '#9a9a9a', '#e8e8e8', '#4a6fd1', '#d45d9a', '#3f9a6b'];
  const EYE_COLORS = ['#2b2220', '#5b3a22', '#7c6a35', '#3f7a4d', '#3d6fa8', '#6d7b86'];
  const LIP_COLORS = ['#7a3b33', '#b45a5a', '#c8343c', '#e27a8c', '#8a5a4a'];
  const GLASS_COLORS = ['#2b2220', '#6d4b33', '#9a9a9a', '#c8343c', '#3d6fa8', '#d9a95f'];
  const FAVOURITE = ['#d9453a', '#ef8a2c', '#e6c229', '#7bbf3a', '#2f8f4e', '#38b2b8', '#3d7fd9', '#2c3e8f', '#8a52c9', '#d85aa6', '#7a5234', '#f2f2f2', '#3b3b3b'];
  const INK = '#2b2220';

  // ---------- head shapes: top half-width, jaw roundness, chin width and chin height ----------
  const SHAPES = {
    round: { rx: 52, k: 30, chin: 34, y: 160 },
    oval: { rx: 48, k: 34, chin: 28, y: 166 },
    square: { rx: 54, k: 44, chin: 44, y: 158 },
    long: { rx: 46, k: 40, chin: 30, y: 170 },
    wide: { rx: 58, k: 30, chin: 40, y: 154 },
    pointed: { rx: 50, k: 24, chin: 12, y: 164 },
  };
  const CY = 98; // where the round top of the head meets the jaw

  // ---------- the parts. Every style is a list of choices; numbers are steps. ----------
  const HAIR = ['none', 'crop', 'side', 'buzz', 'bob', 'long', 'ponytail', 'bun', 'curly', 'afro', 'spiky', 'mohawk', 'receding'];
  const BROWS = ['straight', 'arched', 'thick', 'thin', 'cross', 'worried'];
  const EYES = ['round', 'dot', 'oval', 'almond', 'sleepy', 'lashes', 'happy', 'wide'];
  const NOSES = ['curve', 'dot', 'button', 'triangle', 'long', 'wide'];
  const MOUTHS = ['smile', 'grin', 'flat', 'small', 'smirk', 'laugh', 'frown', 'lips'];
  const GLASSES = ['none', 'round', 'square', 'half', 'sun'];
  const BEARDS = ['none', 'moustache', 'goatee', 'full', 'stubble'];

  const choice = list => ({ kind: 'choice', list });
  // A place in the list, or any colour as '#rrggbb'.
  const color = list => ({ kind: 'color', list });
  const step = n => ({ kind: 'int', min: -n, max: n });
  const flag = { kind: 'bool' };
  /** Every field of a face, what it may hold, and what it starts as. */
  const SPEC = {
    face: { shape: [choice(Object.keys(SHAPES)), 'round'], skin: [color(SKIN), 1] },
    hair: { style: [choice(HAIR), 'crop'], color: [color(HAIR_COLORS), 1], flip: [flag, false] },
    brows: { style: [choice(BROWS), 'straight'], color: [color(HAIR_COLORS), 1], size: [step(4), 0], y: [step(5), 0], gap: [step(5), 0], tilt: [step(4), 0] },
    eyes: { style: [choice(EYES), 'round'], color: [color(EYE_COLORS), 1], size: [step(4), 0], y: [step(6), 0], gap: [step(5), 0], tilt: [step(4), 0] },
    nose: { style: [choice(NOSES), 'curve'], size: [step(4), 0], y: [step(5), 0] },
    mouth: { style: [choice(MOUTHS), 'smile'], color: [color(LIP_COLORS), 0], size: [step(4), 0], y: [step(5), 0] },
    extras: {
      glasses: [choice(GLASSES), 'none'], glassesColor: [color(GLASS_COLORS), 0], beard: [choice(BEARDS), 'none'],
      mole: [flag, false], moleX: [step(8), 4], moleY: [step(8), 4], blush: [flag, false], freckles: [flag, false],
    },
    color: [color(FAVOURITE), 6],
  };
  const NAME_MAX = 30;

  function valid(rule, v) {
    if (rule.kind === 'choice') return rule.list.includes(v);
    if (rule.kind === 'bool') return typeof v === 'boolean';
    if (rule.kind === 'color') return (Number.isInteger(v) && v >= 0 && v < rule.list.length) || (typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v));
    return Number.isInteger(v) && v >= rule.min && v <= rule.max;
  }
  /** A clean face from anything: unknown fields dropped, bad values replaced by defaults. */
  function sanitize(input) {
    const src = input && typeof input === 'object' ? input : {};
    const out = { name: typeof src.name === 'string' ? src.name.trim().slice(0, NAME_MAX) : '' };
    for (const [part, fields] of Object.entries(SPEC)) {
      if (Array.isArray(fields)) { out[part] = valid(fields[0], src[part]) ? src[part] : fields[1]; continue; }
      const given = src[part] && typeof src[part] === 'object' ? src[part] : {};
      out[part] = {};
      for (const [k, [rule, dflt]] of Object.entries(fields)) out[part][k] = valid(rule, given[k]) ? given[k] : dflt;
    }
    return out;
  }
  const blank = () => sanitize({});

  /** A random face. Adjustments stay near the middle, so random faces look ordinary. */
  function random(rng = Math.random) {
    const any = list => list[Math.floor(rng() * list.length)];
    const near = n => Math.round((rng() - 0.5) * n);
    const hair = Math.floor(rng() * HAIR_COLORS.length * 1.6) % 9; // mostly natural colours
    return sanitize({
      face: { shape: any(Object.keys(SHAPES)), skin: Math.floor(rng() * SKIN.length) },
      hair: { style: any(HAIR.slice(1)), color: hair, flip: rng() < 0.5 },
      brows: { style: any(BROWS), color: hair, size: near(2), y: near(2), gap: near(2), tilt: near(2) },
      eyes: { style: any(EYES), color: Math.floor(rng() * EYE_COLORS.length), size: near(2), y: near(2), gap: near(2), tilt: near(2) },
      nose: { style: any(NOSES), size: near(2), y: near(2) },
      mouth: { style: any(MOUTHS), color: Math.floor(rng() * LIP_COLORS.length), size: near(2), y: near(2) },
      extras: {
        glasses: rng() < 0.25 ? any(GLASSES.slice(1)) : 'none', glassesColor: Math.floor(rng() * GLASS_COLORS.length),
        beard: rng() < 0.2 ? any(BEARDS.slice(1)) : 'none', mole: rng() < 0.15, moleX: near(12), moleY: near(12),
        blush: rng() < 0.3, freckles: rng() < 0.15,
      },
      color: Math.floor(rng() * FAVOURITE.length),
    });
  }

  // ---------- colour helpers ----------
  const colorOf = (list, v) => (typeof v === 'string' ? v : list[v]);
  function mix(hex, other, t) {
    const a = parseInt(hex.slice(1), 16), b = parseInt(other.slice(1), 16);
    const ch = (n, s) => Math.round(((n >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return `#${[16, 8, 0].map(s => ch(a, s).toString(16).padStart(2, '0')).join('')}`;
  }
  const darker = (hex, t = 0.18) => mix(hex, '#000000', t);
  const lighter = (hex, t = 0.6) => mix(hex, '#ffffff', t);

  // ---------- drawing ----------
  const g = (attrs, ...kids) => ['g', attrs, ...kids];
  const path = (d, attrs = {}) => ['path', { d, ...attrs }];
  const stroke = (d, color, width, extra = {}) => path(d, { fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra });
  const circle = (cx, cy, r, fill, extra = {}) => ['circle', { cx, cy, r, fill, ...extra }];
  const ellipse = (cx, cy, rx, ry, fill, extra = {}) => ['ellipse', { cx, cy, rx, ry, fill, ...extra }];
  const mirror = (...kids) => g({ transform: 'translate(200 0) scale(-1 1)' }, ...kids);
  const scaleOf = n => 1 + 0.1 * n;

  function headPath(s) {
    const L = 100 - s.rx, R = 100 + s.rx;
    return `M ${L} ${CY} A ${s.rx} 58 0 0 1 ${R} ${CY} C ${R} ${CY + s.k} ${100 + s.chin} ${s.y} 100 ${s.y} C ${100 - s.chin} ${s.y} ${L} ${CY + s.k} ${L} ${CY} Z`;
  }

  // Hair is drawn for a head 52 wide and stretched to the head's width. Each style has a back part (behind the head) and a front part.
  const FRINGE = 'M 48 92 C 46 50 70 32 100 32 C 130 32 154 50 152 92 C 146 66 124 54 100 54 C 76 54 54 66 48 92 Z';
  function hairParts(style) {
    switch (style) {
      case 'crop': return [[], [path('M 46 92 C 44 50 70 32 100 32 C 130 32 156 50 154 92 C 148 72 140 62 128 58 C 110 66 84 66 70 58 C 60 64 52 74 46 92 Z')]];
      case 'side': return [[], [path('M 46 98 C 40 48 70 30 102 30 C 134 30 160 48 154 98 C 150 76 144 64 136 58 C 112 70 80 64 62 50 C 54 62 48 78 46 98 Z')]];
      case 'buzz': return [[], [path('M 48 86 C 48 52 72 36 100 36 C 128 36 152 52 152 86 C 140 64 122 56 100 56 C 78 56 60 64 48 86 Z', { opacity: 0.85 })]];
      case 'bob': return [[path('M 40 124 C 34 60 62 28 100 28 C 138 28 166 60 160 124 L 146 130 L 146 96 L 54 96 L 54 130 Z')],
        [path('M 48 92 C 46 50 70 32 100 32 C 130 32 154 50 152 92 C 140 72 128 66 100 64 C 76 64 60 72 48 92 Z')]];
      case 'long': return [[path('M 38 176 C 24 92 50 28 100 28 C 150 28 176 92 162 176 L 140 176 L 140 96 L 60 96 L 60 176 Z')],
        [path('M 48 102 C 44 50 70 30 100 30 C 130 30 156 50 152 102 C 146 74 128 56 100 52 C 72 56 54 74 48 102 Z')]];
      case 'ponytail': return [[path('M 146 66 C 186 74 190 132 170 156 C 168 124 160 98 144 86 Z')], [path(FRINGE)]];
      case 'bun': return [[circle(100, 28, 19, 'currentColor')], [path(FRINGE)]];
      case 'curly': {
        const curls = [];
        for (let i = 0; i <= 10; i++) {
          const t = Math.PI * (1 + i / 10);
          curls.push(circle(+(100 + 54 * Math.cos(t)).toFixed(1), +(82 + 46 * Math.sin(t)).toFixed(1), 14, 'currentColor'));
        }
        return [[], [path(FRINGE), ...curls]];
      }
      case 'afro': return [[circle(100, 74, 72, 'currentColor')], [path('M 50 86 C 56 62 76 54 100 54 C 124 54 144 62 150 86 C 150 60 130 40 100 40 C 70 40 50 60 50 86 Z')]];
      case 'spiky': return [[], [path('M 46 94 L 42 60 L 58 66 L 58 36 L 76 52 L 84 22 L 100 46 L 116 22 L 124 52 L 142 36 L 142 66 L 158 60 L 154 94 C 140 68 120 60 100 60 C 80 60 60 68 46 94 Z')]];
      case 'mohawk': return [[], [path('M 48 86 C 48 52 72 36 100 36 C 128 36 152 52 152 86 C 140 64 122 56 100 56 C 78 56 60 64 48 86 Z', { opacity: 0.35 }),
        path('M 88 62 L 84 18 C 92 8 108 8 116 18 L 112 62 Z')]];
      case 'receding': {
        const side = path('M 48 94 C 46 68 54 52 64 46 C 66 60 70 70 74 76 C 62 80 52 86 48 94 Z');
        return [[], [side, mirror(side), path('M 82 40 C 92 37 108 37 118 40 C 110 44 90 44 82 40 Z', { opacity: 0.6 })]];
      }
      default: return [[], []];
    }
  }

  function eyeShape(style, iris, lid) {
    const white = '#ffffff', line = { stroke: INK, 'stroke-width': 1.6 };
    const lookAt = (r) => [circle(1, 0.5, r, iris), circle(1, 0.5, r * 0.45, '#111111'), circle(2.8, -1.6, r * 0.28, white)];
    switch (style) {
      case 'dot': return [circle(0, 0, 4.5, INK)];
      case 'oval': return [ellipse(0, 0, 10, 7, white, line), ...lookAt(4.6)];
      case 'almond': return [path('M -11 0 C -6 -7 6 -7 11 0 C 6 5 -6 5 -11 0 Z', { fill: white, ...line }), ...lookAt(4)];
      case 'sleepy': return [path('M -11 0 C -6 -7 6 -7 11 0 C 6 5 -6 5 -11 0 Z', { fill: white, ...line }), ...lookAt(4),
        path('M -12 0.5 C -6 -8 6 -8 12 0.5 C 6 -1.5 -6 -1.5 -12 0.5 Z', { fill: lid, stroke: INK, 'stroke-width': 1.4 })];
      case 'lashes': return [ellipse(0, 0, 9, 8.5, white, line), ...lookAt(5),
        stroke('M 6 -6 L 10 -10 M 9 -3 L 13 -6 M 2 -8 L 4 -12', INK, 1.6)];
      case 'happy': return [stroke('M -9 3 C -5 -6 5 -6 9 3', INK, 2.6)];
      case 'wide': return [circle(0, 0, 11, white, line), ...lookAt(6)];
      default: return [ellipse(0, 0, 9, 9, white, line), ...lookAt(5.4)];
    }
  }
  function browShape(style, c) {
    switch (style) {
      case 'arched': return [path('M -13 3 C -6 -6 6 -6 13 1 L 12 4 C 6 -2 -6 -2 -12 6 Z', { fill: c })];
      case 'thick': return [path('M -13 -3 L 13 -1 L 12 5 L -12 4 Z', { fill: c })];
      case 'thin': return [stroke('M -12 1 C -4 -3 4 -3 12 0', c, 2)];
      case 'cross': return [path('M -12 -4 L 12 2 L 12 6 L -12 0 Z', { fill: c })];
      case 'worried': return [path('M -12 4 L 12 -4 L 12 0 L -12 8 Z', { fill: c })];
      default: return [path('M -12 -2 L 12 -2 L 12 2.5 L -12 2.5 Z', { fill: c })];
    }
  }
  function noseShape(style, skin) {
    const shade = darker(skin, 0.28);
    switch (style) {
      case 'dot': return [ellipse(0, 0, 3, 2.5, shade)];
      case 'button': return [ellipse(0, 0, 7, 5, darker(skin, 0.08)), circle(-2.6, 1.5, 1.2, shade), circle(2.6, 1.5, 1.2, shade)];
      case 'triangle': return [path('M 0 -10 L 6 4 L -6 4 Z', { fill: darker(skin, 0.14) })];
      case 'long': return [stroke('M 0 -14 L -1 2 C -1 5 3 5 6 3', shade, 2.4)];
      case 'wide': return [stroke('M -9 1 C -7 6 -2 6 0 4 C 2 6 7 6 9 1', shade, 2.4)];
      default: return [stroke('M -1 -10 C -4 -2 -6 2 -2 4 C 0 5 3 5 5 3', shade, 2.4)];
    }
  }
  function mouthShape(style, lip) {
    const dark = '#4a1f1c';
    switch (style) {
      case 'grin': return [path('M -15 -3 C -8 12 8 12 15 -3 Z', { fill: dark }), path('M -12.5 -2 L 12.5 -2 C 10 2 -10 2 -12.5 -2 Z', { fill: '#ffffff' })];
      case 'flat': return [stroke('M -11 0 L 11 0', lip, 3)];
      case 'small': return [ellipse(0, 0, 4, 5, dark)];
      case 'smirk': return [stroke('M -12 2 C -4 4 6 2 13 -5', lip, 3)];
      case 'laugh': return [path('M -15 -4 C -12 16 12 16 15 -4 Z', { fill: dark }), ellipse(0, 7, 7, 3.5, '#e27a8c')];
      case 'frown': return [stroke('M -12 5 C -6 -3 6 -3 12 5', lip, 3)];
      case 'lips': return [path('M -14 0 C -8 -5 -3 -2 0 -3 C 3 -2 8 -5 14 0 C 8 7 -8 7 -14 0 Z', { fill: lip }), stroke('M -13 0 C -6 1.5 6 1.5 13 0', darker(lip, 0.35), 1.2)];
      default: return [stroke('M -14 -2 C -6 8 6 8 14 -2', lip, 3)];
    }
  }
  function glasses(style, c, gap, y, size) {
    if (style === 'none') return [];
    const s = 1 + 0.05 * size, half = gap / 2, w = 13 * s, h = 11 * s;
    const lens = cx => {
      switch (style) {
        case 'round': return circle(cx, y, 13 * s, 'none', { stroke: c, 'stroke-width': 2.4 });
        case 'half': return stroke(`M ${cx - w} ${y - 2} L ${cx + w} ${y - 2}`, c, 3.4);
        case 'sun': return path(`M ${cx - w} ${y - h} L ${cx + w} ${y - h} L ${cx + w - 2} ${y + h} L ${cx - w + 2} ${y + h} Z`, { fill: '#1d1d1f', 'fill-opacity': 0.88, stroke: c, 'stroke-width': 2 });
        default: return path(`M ${cx - w} ${y - h} L ${cx + w} ${y - h} L ${cx + w} ${y + h} L ${cx - w} ${y + h} Z`, { fill: 'none', stroke: c, 'stroke-width': 2.4 });
      }
    };
    const inner = half - w;
    return [lens(100 - half), lens(100 + half), stroke(`M ${100 - inner} ${y - 2} C ${100 - inner / 2} ${y - 5} ${100 + inner / 2} ${y - 5} ${100 + inner} ${y - 2}`, c, 2.2),
      stroke(`M ${100 - half - w} ${y - 3} L ${100 - half - w - 8} ${y - 5} M ${100 + half + w} ${y - 3} L ${100 + half + w + 8} ${y - 5}`, c, 2.2)];
  }
  function beard(style, c, s, mouthY) {
    if (style === 'none') return [];
    const L = 100 - s.rx, R = 100 + s.rx;
    const moustache = path(`M 100 ${mouthY - 9} C 92 ${mouthY - 13} 80 ${mouthY - 10} 82 ${mouthY - 2} C 88 ${mouthY - 6} 96 ${mouthY - 6} 100 ${mouthY - 5} C 104 ${mouthY - 6} 112 ${mouthY - 6} 118 ${mouthY - 2} C 120 ${mouthY - 10} 108 ${mouthY - 13} 100 ${mouthY - 9} Z`, { fill: c });
    const band = `M ${L} 108 C ${L} ${CY + s.k} ${100 - s.chin} ${s.y + 6} 100 ${s.y + 6} C ${100 + s.chin} ${s.y + 6} ${R} ${CY + s.k} ${R} 108 `
      + `L ${R - 12} 110 C ${R - 12} ${mouthY + 2} ${100 + 26} ${mouthY + 14} 100 ${mouthY + 14} C ${100 - 26} ${mouthY + 14} ${L + 12} ${mouthY + 2} ${L + 12} 110 Z`;
    switch (style) {
      case 'moustache': return [moustache];
      case 'goatee': return [path(`M 88 ${mouthY + 9} C 90 ${s.y + 6} 110 ${s.y + 6} 112 ${mouthY + 9} C 106 ${mouthY + 12} 94 ${mouthY + 12} 88 ${mouthY + 9} Z`, { fill: c }), moustache];
      case 'stubble': return [path(band, { fill: c, opacity: 0.3 })];
      default: return [path(band, { fill: c }), moustache];
    }
  }

  /** The whole face as a tree, on a 200 by 200 square. */
  function draw(input) {
    const a = sanitize(input);
    const s = SHAPES[a.face.shape], skin = colorOf(SKIN, a.face.skin), hair = colorOf(HAIR_COLORS, a.hair.color);
    const fav = colorOf(FAVOURITE, a.color);
    const eyeY = 96 + 2 * a.eyes.y, gap = 40 + 3 * a.eyes.gap;
    const browY = eyeY - 18 + 2 * a.brows.y, browGap = gap + 3 * a.brows.gap;
    const noseY = 120 + 2 * a.nose.y, mouthY = 142 + 2 * a.mouth.y;
    const [hairBack, hairFront] = hairParts(a.hair.style);
    const hairGroup = parts => g({ fill: hair, color: hair, transform: `${a.hair.flip ? 'translate(200 0) scale(-1 1) ' : ''}translate(100 0) scale(${s.rx / 52} 1) translate(-100 0)` }, ...parts);
    // A feature drawn for the left side is mirrored for the right, so tilts and shapes stay symmetric.
    const pair = (x, y, tilt, size, kids) => [
      g({ transform: `translate(${100 - x} ${y}) rotate(${tilt}) scale(${size})` }, ...kids),
      g({ transform: `translate(${100 + x} ${y}) scale(-1 1) rotate(${tilt}) scale(${size})` }, ...kids)];
    const cheekY = eyeY + 24;
    return ['svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 200 200', width: 200, height: 200 },
      ['rect', { width: 200, height: 200, fill: lighter(fav, 0.72) }],
      path('M 24 200 C 24 170 58 160 100 160 C 142 160 176 170 176 200 Z', { fill: fav }),
      path('M 86 136 L 114 136 L 114 166 C 106 172 94 172 86 166 Z', { fill: darker(skin, 0.12) }),
      hairGroup(hairBack),
      ellipse(100 - s.rx, 106, 9, 13, skin), ellipse(100 + s.rx, 106, 9, 13, skin),
      ellipse(100 - s.rx, 106, 4, 7, darker(skin, 0.1)), ellipse(100 + s.rx, 106, 4, 7, darker(skin, 0.1)),
      path(headPath(s), { fill: skin }),
      ...(a.extras.blush ? [ellipse(100 - gap / 2 - 6, cheekY, 10, 6, '#ef6f7f', { opacity: 0.35 }), ellipse(100 + gap / 2 + 6, cheekY, 10, 6, '#ef6f7f', { opacity: 0.35 })] : []),
      ...(a.extras.freckles ? [-1, 1].flatMap(side => [[-6, -2], [0, 2], [6, -1]].map(([dx, dy]) => circle(100 + side * (gap / 2 + 2 + dx), cheekY + dy, 1.4, darker(skin, 0.35)))) : []),
      ...(a.extras.mole ? [circle(100 + 3 * a.extras.moleX, 130 + 3 * a.extras.moleY, 2.2, darker(skin, 0.55))] : []),
      ...beard(a.extras.beard, hair, s, mouthY),
      g({ transform: `translate(100 ${noseY}) scale(${scaleOf(a.nose.size)})` }, ...noseShape(a.nose.style, skin)),
      g({ transform: `translate(100 ${mouthY}) scale(${scaleOf(a.mouth.size)})` }, ...mouthShape(a.mouth.style, colorOf(LIP_COLORS, a.mouth.color))),
      ...pair(gap / 2, eyeY, 5 * a.eyes.tilt, scaleOf(a.eyes.size), eyeShape(a.eyes.style, colorOf(EYE_COLORS, a.eyes.color), darker(skin, 0.06))),
      ...pair(browGap / 2, browY, 5 * a.brows.tilt, scaleOf(a.brows.size), browShape(a.brows.style, colorOf(HAIR_COLORS, a.brows.color))),
      hairGroup(hairFront),
      ...glasses(a.extras.glasses, colorOf(GLASS_COLORS, a.extras.glassesColor), gap, eyeY, a.eyes.size),
    ];
  }

  // ---------- writing the tree as text ----------
  const escape = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function toSVG(node) {
    const [tag, attrs, ...kids] = node;
    const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${escape(v)}"`).join('');
    return kids.length ? `<${tag}${a}>${kids.map(toSVG).join('')}</${tag}>` : `<${tag}${a}/>`;
  }

  const api = { SPEC, SHAPES, HAIR, BROWS, EYES, NOSES, MOUTHS, GLASSES, BEARDS, SKIN, HAIR_COLORS, EYE_COLORS, LIP_COLORS, GLASS_COLORS, FAVOURITE,
    NAME_MAX, sanitize, blank, random, draw, toSVG, mix, colorOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Face = api;
})(typeof window !== 'undefined' ? window : globalThis);
