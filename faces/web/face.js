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
  const HAIR = ['none', 'crop', 'side', 'buzz', 'bob', 'long', 'ponytail', 'bun', 'curly', 'afro', 'spiky', 'mohawk', 'receding',
    'bangs', 'pixie', 'bowl', 'quiff', 'curtains', 'wavy', 'mullet', 'pigtails', 'braids', 'dreads', 'cornrows', 'undercut',
    'crewcut', 'fade', 'hightop', 'flattop', 'caesar', 'waves', 'slickback', 'pompadour', 'combover', 'fauxhawk', 'messy', 'curlytop', 'twists', 'manbun', 'flow', 'fin',
    // In the manner of Avatar: The Last Airbender.
    'arrow', 'loops', 'wolftail', 'headband', 'shaggy', 'phoenix', 'royal', 'longbraid', 'twinbuns', 'threetails', 'general', 'firelord', 'rebel'];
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
  const CAP = 'M 48 86 C 48 52 72 36 100 36 C 128 36 152 52 152 86 C 140 64 122 56 100 56 C 78 56 60 64 48 86 Z'; // cropped close
  const FADE = 'M 48 98 A 52 58 0 0 1 152 98 C 146 72 124 57 100 57 C 76 57 54 72 48 98 Z'; // see-through, so it keeps to the skull
  const SWEPT = 'M 47 96 C 44 50 70 31 100 31 C 130 31 156 50 153 96 C 149 74 132 56 100 53 C 68 56 51 74 47 96 Z'; // pulled back off the forehead
  const LONG_BACK = 'M 38 176 C 24 92 50 28 100 28 C 150 28 176 92 162 176 L 140 176 L 140 96 L 60 96 L 60 176 Z';
  const GOLD = '#d9a441', TIE = '#3d6fa8';
  const strands = (d, width = 1.6) => stroke(d, '#000000', width, { opacity: 0.25 });
  /** A plait hanging from x, y: n overlapping lobes that narrow downwards, a tie and a tuft. */
  function plait(x, y, n, r, tie) {
    const lobes = [];
    for (let i = 0; i < n; i++) {
      const cy = y + i * r * 1.25, w = r * (1 - 0.25 * i / n);
      lobes.push(ellipse(x, cy, w, r * 0.85, 'currentColor'), strands(`M ${x - w * 0.7} ${cy - r * 0.2} L ${x} ${cy + r * 0.5} L ${x + w * 0.7} ${cy - r * 0.2}`));
    }
    const end = y + n * r * 1.25 - r * 0.4;
    return [path(`M ${x - r * 0.5} ${end} L ${x + r * 0.5} ${end} L ${x + r * 0.7} ${end + r * 1.3} L ${x} ${end + r * 1.7} L ${x - r * 0.7} ${end + r * 1.3} Z`), ...lobes,
      ['rect', { x: x - r * 0.6, y: end - 2, width: r * 1.2, height: 4, rx: 2, fill: tie }]];
  }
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
      case 'bangs': return [[path(LONG_BACK)], [path('M 46 104 C 42 50 70 30 100 30 C 130 30 158 50 154 104 L 144 104 L 142 78 L 58 78 L 56 104 Z'), strands('M 74 60 L 73 76 M 91 56 L 91 76 M 109 56 L 109 76 M 126 60 L 127 76')]];
      case 'pixie': return [[], [path('M 45 108 C 40 50 68 29 102 29 C 136 29 160 52 155 106 L 148 92 L 145 74 C 126 78 98 72 80 56 C 76 68 66 78 56 82 L 53 100 Z'), strands('M 82 54 C 92 46 104 42 116 42 M 92 62 C 106 54 120 52 134 56')]];
      case 'bowl': return [[path('M 42 112 C 34 56 62 28 100 28 C 138 28 166 56 158 112 Z')], [path('M 43 100 C 38 48 68 28 100 28 C 132 28 162 48 157 100 C 154 88 150 82 146 80 C 118 72 82 72 54 80 C 50 82 46 88 43 100 Z'), strands('M 66 42 C 82 34 98 33 112 36')]];
      case 'quiff': return [[], [path(FADE, { opacity: 0.6 }), path('M 58 66 C 50 40 68 14 104 12 C 134 10 152 26 144 46 C 148 52 146 60 142 66 C 122 54 82 52 58 66 Z'), strands('M 70 52 C 74 34 92 24 114 24 M 88 50 C 94 38 110 32 130 34')]];
      case 'curtains': return [[], [path('M 45 110 C 38 50 68 29 100 29 C 132 29 162 50 155 110 C 151 92 140 70 100 44 C 60 70 49 92 45 110 Z'), strands('M 94 38 C 74 46 58 62 51 82 M 106 38 C 126 46 142 62 149 82')]];
      case 'wavy': return [[path('M 44 80 C 28 96 42 110 32 126 C 24 142 40 152 32 172 C 44 184 58 178 64 168 L 62 96 L 138 96 L 136 168 C 142 178 156 184 168 172 C 160 152 176 142 168 126 C 158 110 172 96 156 80 C 154 44 128 28 100 28 C 72 28 46 44 44 80 Z')],
        [path('M 47 104 C 40 50 70 30 100 30 C 130 30 160 50 153 104 C 150 86 142 78 138 66 C 120 70 98 62 86 48 C 80 66 58 74 47 104 Z')]];
      case 'mullet': return [[path('M 48 84 C 38 116 44 144 34 168 L 48 162 L 52 174 L 64 162 L 64 100 L 136 100 L 136 162 L 148 174 L 152 162 L 166 168 C 156 144 162 116 152 84 Z')],
        [path('M 46 92 L 48 62 C 56 38 78 27 100 28 C 124 27 144 38 152 62 L 154 92 L 144 70 L 134 76 L 124 62 L 112 72 L 100 60 L 88 72 L 76 62 L 66 76 L 56 70 Z')]];
      case 'pigtails': {
        const tail = [path('M 50 74 C 18 58 6 98 16 142 C 24 136 30 134 38 126 C 34 108 42 94 54 88 Z'), circle(47, 80, 6, '#d85aa6')];
        return [[...tail, mirror(...tail)], [path(FRINGE), strands('M 100 34 L 100 52')]];
      }
      case 'braids': return [[], [path(SWEPT), strands('M 100 32 L 100 52'), ...plait(43, 104, 6, 9, '#c8343c'), ...plait(157, 104, 6, 9, '#c8343c')]];
      case 'dreads': {
        const locks = [];
        for (const [x, end] of [[40, 146], [49, 160], [58, 168], [142, 168], [151, 160], [160, 146]]) locks.push(stroke(`M ${100 + (x - 100) * 0.8} 60 C ${x} 80 ${x} 110 ${x} ${end}`, 'currentColor', 9), circle(x, end - 10, 3, GOLD));
        return [locks, [path(SWEPT), ...[68, 84, 100, 116, 132].map(x => stroke(`M ${100 + (x - 100) * 0.6} 38 L ${x} ${60 + Math.abs(x - 100) * 0.35}`, 'currentColor', 9)),
          strands('M 86 40 L 76 58 M 96 38 L 92 58 M 104 38 L 108 58 M 114 40 L 124 58')]];
      }
      case 'cornrows': return [[], [path(CAP), stroke('M 61 70 C 62 58 68 49 76 43 M 78 60 C 79 52 83 45 88 40 M 100 57 L 100 38 M 122 60 C 121 52 117 45 112 40 M 139 70 C 138 58 132 49 124 43', '#ffffff', 2, { opacity: 0.4 })]];
      case 'undercut': return [[], [path(FADE, { opacity: 0.35 }), path('M 60 58 C 66 30 96 22 122 28 C 146 34 156 54 150 84 C 142 68 128 60 110 60 C 92 62 74 62 60 58 Z'), strands('M 74 52 C 90 38 116 36 136 50')]];
      case 'crewcut': return [[], [path(FADE, { opacity: 0.5 }), path('M 56 70 C 58 44 76 32 100 32 C 124 32 142 44 144 70 C 132 58 118 55 100 55 C 82 55 68 58 56 70 Z')]];
      case 'fade': return [[], [path(FADE, { opacity: 0.3 }), path('M 53 73 A 52 58 0 0 1 147 73 C 140 65 132 60 128 59 L 72 59 C 68 60 60 65 53 73 Z', { opacity: 0.5 }), path('M 62 60 C 62 40 78 29 100 29 C 122 29 138 40 138 60 L 130 57 L 70 57 Z')]];
      case 'hightop': return [[], [path(FADE, { opacity: 0.45 }), path('M 58 66 L 54 16 C 54 8 62 6 70 6 L 130 6 C 138 6 146 8 146 16 L 142 66 C 132 58 118 56 100 56 C 82 56 68 58 58 66 Z'), strands('M 132 57 L 143 44 M 125 56 L 144 34')]];
      case 'flattop': return [[], [path(FADE, { opacity: 0.45 }), path('M 58 66 L 54 27 L 146 27 L 142 66 C 132 58 118 56 100 56 C 82 56 68 58 58 66 Z'), strands('M 66 28 L 67 38 M 80 28 L 80 38 M 94 28 L 94 38 M 108 28 L 108 38 M 122 28 L 121 38 M 135 28 L 134 38')]];
      case 'caesar': return [[], [path('M 48 94 C 44 50 70 33 100 33 C 130 33 156 50 152 94 L 145 72 L 137 66 L 128 70 L 119 65 L 110 70 L 100 65 L 90 70 L 81 65 L 72 70 L 63 66 L 55 72 Z'), strands('M 78 48 L 76 60 M 92 45 L 91 59 M 108 45 L 109 59 M 122 48 L 124 60')]];
      case 'waves': return [[], [path(CAP), stroke('M 62 62 C 72 50 128 50 138 62 M 68 53 C 78 43 122 43 132 53 M 78 45 C 88 38 112 38 122 45', '#ffffff', 1.8, { opacity: 0.3, 'stroke-dasharray': '7 4' })]];
      case 'slickback': return [[], [path('M 48 92 C 42 46 68 25 100 25 C 132 25 158 46 152 92 C 148 70 134 53 100 50 C 66 53 52 70 48 92 Z'), strands('M 68 58 C 68 46 74 38 82 32 M 84 52 C 84 42 88 34 93 29 M 100 50 L 100 28 M 116 52 C 116 42 112 34 107 29 M 132 58 C 132 46 126 38 118 32')]];
      case 'pompadour': return [[], [path('M 48 94 C 46 70 52 56 62 50 L 138 50 C 148 56 154 70 152 94 L 143 68 L 57 68 Z'), path('M 56 64 C 38 34 62 8 102 8 C 142 8 164 34 144 64 C 126 50 76 50 56 64 Z'), strands('M 66 50 C 64 32 80 20 102 20 C 124 20 138 32 134 50 M 80 46 C 82 36 90 31 102 31 C 114 31 120 36 121 46')]];
      case 'combover': return [[], [path(FADE, { opacity: 0.5 }), path('M 62 56 C 72 34 96 26 120 29 C 146 33 156 54 151 86 C 146 72 138 64 128 62 C 106 66 80 64 62 56 Z'), strands('M 72 52 C 88 38 112 34 132 42 M 80 58 C 98 48 122 46 140 56')]];
      case 'fauxhawk': return [[], [path(FADE, { opacity: 0.55 }), path('M 68 62 L 66 42 L 76 46 L 78 26 L 88 34 L 96 12 L 104 30 L 114 18 L 118 36 L 128 28 L 126 46 L 135 44 L 132 62 C 118 54 82 54 68 62 Z')]];
      case 'messy': return [[], [path('M 46 98 L 40 78 L 48 76 L 40 56 L 54 56 L 52 36 L 68 42 L 74 22 L 90 34 L 104 18 L 112 32 L 130 22 L 132 40 L 150 38 L 146 56 L 161 60 L 152 76 L 159 82 L 154 98 L 144 74 L 132 82 L 124 64 L 108 78 L 98 62 L 84 76 L 76 62 L 64 80 L 56 74 Z'), strands('M 80 56 C 82 46 88 42 94 40 M 114 58 C 116 48 122 44 128 44')]];
      case 'curlytop': return [[], [path(FADE, { opacity: 0.45 }), ...[[64, 54], [76, 60], [90, 57], [104, 61], [118, 57], [132, 57], [66, 40], [80, 32], [96, 28], [112, 29], [126, 36], [136, 45], [84, 46], [102, 44], [118, 45]].map(([x, y]) => circle(x, y, 11, 'currentColor')),
        strands('M 72 44 C 70 38 78 34 82 40 M 92 38 C 90 32 98 28 102 34 M 114 42 C 112 36 120 32 124 38 M 84 58 C 82 52 90 48 94 54 M 106 58 C 104 52 112 48 116 54')]];
      case 'twists': return [[], [path(FADE, { opacity: 0.55 }), ...[[60, 48, 66], [68, 34, 62], [79, 24, 66], [90, 18, 60], [101, 16, 66], [112, 18, 60], [123, 24, 66], [133, 34, 62], [140, 48, 66]].map(([x, top, end]) => stroke(`M ${100 + (x - 100) * 0.95} ${end} L ${x} ${top}`, 'currentColor', 10)),
        strands('M 74 42 L 74 58 M 85 34 L 85 56 M 96 32 L 96 56 M 107 32 L 107 56 M 118 34 L 118 56 M 128 42 L 128 58')]];
      case 'manbun': return [[circle(100, 25, 14, 'currentColor')], [path(FADE, { opacity: 0.45 }), path('M 58 66 C 60 44 78 32 100 32 C 122 32 140 44 142 66 C 130 55 116 52 100 52 C 84 52 70 55 58 66 Z'), strands('M 76 54 C 80 44 88 37 95 34 M 124 54 C 120 44 112 37 105 34 M 90 24 C 94 17 106 17 110 24')]];
      // Swept back to the collar.
      case 'flow': return [[path('M 46 80 C 34 108 42 132 32 150 C 46 154 60 148 66 138 L 134 138 C 140 148 154 154 168 150 C 158 132 166 108 154 80 Z')],
        [path('M 47 104 C 38 48 66 25 98 27 C 134 23 162 48 153 104 C 151 80 138 58 112 47 C 82 52 54 74 47 104 Z'), strands('M 104 46 C 84 44 64 58 54 78 M 118 44 C 134 50 146 64 150 80')]];
      // A tall swept-back crest with ribs, like the fin on a cartoon fish.
      case 'fin': return [[], [path('M 64 64 C 58 40 70 14 98 8 C 120 2 146 4 166 16 C 156 20 154 24 160 32 C 150 33 148 38 153 46 C 144 47 142 54 143 66 C 126 53 82 53 64 64 Z'),
        strands('M 78 55 C 78 36 92 20 118 12 M 94 53 C 96 40 112 28 142 20 M 111 53 C 114 44 126 38 144 35 M 127 56 C 130 50 136 48 143 48', 4)]];
      // A shaved head with a blue arrow, whatever the hair colour.
      case 'arrow': return [[], [path('M 93 40 L 107 40 L 107 62 L 119 62 L 100 80 L 81 62 L 93 62 Z', { fill: '#4f9fd0' })]];
      // Two loops from the parting to the back, over long hair.
      case 'loops': {
        const loop = ['M 78 50 C 64 72 66 100 60 118 C 54 130 42 122 44 90'].flatMap(d => [strands(d, 8), stroke(d, 'currentColor', 5.5)]).concat([circle(74, 57, 4.5, TIE)]);
        return [[path(LONG_BACK)], [path(SWEPT), strands('M 100 32 L 100 52'), ...loop, mirror(...loop)]];
      }
      // Shaved sides and a short tail tied up at the crown.
      case 'wolftail': return [[path('M 90 38 C 78 24 78 10 88 2 L 94 11 L 101 0 L 107 11 L 115 4 C 122 14 120 28 110 38 Z')],
        [path(FADE, { opacity: 0.3 }), path('M 66 62 C 68 42 82 33 100 33 C 118 33 132 42 134 62 C 122 55 78 55 66 62 Z'), ['rect', { x: 89, y: 28, width: 22, height: 7, rx: 3, fill: TIE }]]];
      // A big low bun, a wide band and a heavy fringe over the eyes' corners.
      case 'headband': return [[ellipse(100, 32, 38, 22, 'currentColor')],
        [path('M 46 100 C 42 50 70 31 100 31 C 130 31 158 50 154 100 L 146 82 L 134 90 L 126 74 L 112 82 L 100 70 L 88 82 L 74 74 L 66 90 L 54 82 Z'),
          path('M 50 68 C 58 44 78 36 100 36 C 122 36 142 44 150 68 L 147 76 C 138 54 120 46 100 46 C 80 46 62 54 53 76 Z', { fill: '#5f9b57' }), circle(56, 62, 5, '#efe3b0'), circle(144, 62, 5, '#efe3b0')]];
      case 'shaggy': return [[path('M 44 80 L 36 120 L 48 116 L 50 134 L 62 122 L 138 122 L 150 134 L 152 116 L 164 120 L 156 80 Z')],
        [path('M 44 108 C 34 48 68 26 102 27 C 138 27 166 50 156 108 L 148 88 L 142 98 L 134 72 L 124 86 L 112 66 L 98 84 L 88 66 L 74 86 L 66 74 L 58 98 L 52 88 Z'), strands('M 90 60 C 92 50 98 42 106 38 M 66 68 C 68 56 74 48 82 42')]];
      // Shaved but for one high tail.
      case 'phoenix': return [[path('M 94 36 C 92 8 128 0 156 20 C 178 38 178 82 166 116 C 160 84 152 48 108 38 Z')], [path('M 82 48 C 84 36 92 32 100 32 C 108 32 116 36 118 48 C 108 53 92 53 82 48 Z'), ['rect', { x: 91, y: 26, width: 18, height: 7, rx: 3, fill: '#a8322b' }]]];
      // A topknot with a flame-shaped pin, and a lock down each side of the face.
      case 'royal': {
        const lock = path('M 72 46 C 50 58 42 92 50 138 C 58 116 56 84 80 56 Z');
        return [[ellipse(100, 25, 17, 14, 'currentColor')], [path(SWEPT), lock, mirror(lock), path('M 87 33 C 87 22 93 24 93 14 C 97 17 98 13 100 5 C 102 13 103 17 107 14 C 107 24 113 22 113 33 Z', { fill: GOLD })]];
      }
      // One long plait over the shoulder.
      case 'longbraid': return [[], [path('M 47 98 C 44 50 70 31 100 31 C 130 31 156 50 153 98 C 149 80 142 72 134 68 L 122 74 L 112 62 L 100 72 L 88 62 L 78 74 L 66 68 C 58 72 51 80 47 98 Z'), ...plait(156, 102, 6, 11, '#d85aa6')]];
      case 'twinbuns': return [[path(LONG_BACK), circle(55, 40, 18, 'currentColor'), circle(145, 40, 18, 'currentColor')],
        [path('M 46 104 C 42 50 70 31 100 31 C 130 31 158 50 154 104 L 145 104 L 141 76 C 118 70 82 70 59 76 L 55 104 Z'), strands('M 47 40 C 50 32 60 32 63 40 M 137 40 C 140 32 150 32 153 40')]];
      // A high tail behind and a tied lock on each side.
      case 'threetails': {
        const lock = [path('M 54 78 C 40 92 38 120 44 142 L 52 136 C 54 118 56 100 62 84 Z'), ['rect', { x: 40, y: 104, width: 15, height: 8, rx: 3, fill: TIE }]];
        return [[path('M 88 34 C 72 22 74 8 84 0 L 94 9 L 104 0 L 112 10 L 122 6 C 126 18 122 28 112 34 Z')], [path(SWEPT), ...lock, mirror(...lock), ['rect', { x: 87, y: 26, width: 26, height: 7, rx: 3, fill: TIE }]]];
      }
      // Bald in front, a small topknot, and long at the sides.
      case 'general': return [[path('M 50 78 C 32 96 36 130 40 158 L 60 150 L 62 96 L 138 96 L 140 150 L 160 158 C 164 130 168 96 150 78 Z'), circle(100, 30, 12, 'currentColor')],
        [path('M 47 104 C 44 78 50 58 64 47 C 62 64 58 80 54 104 Z'), path('M 153 104 C 156 78 150 58 136 47 C 138 64 142 80 146 104 Z'), path('M 84 43 C 90 36 110 36 116 43 C 108 46 92 46 84 43 Z')]];
      // Long and straight with a tied-up knot and a five-pointed gold crown.
      case 'firelord': return [[path(LONG_BACK), ellipse(100, 24, 15, 13, 'currentColor')],
        [path(SWEPT), strands('M 78 54 C 80 44 86 38 92 34 M 122 54 C 120 44 114 38 108 34'), path('M 84 34 L 80 16 L 89 22 L 92 8 L 97 18 L 100 2 L 103 18 L 108 8 L 111 22 L 120 16 L 116 34 Z', { fill: GOLD })]];
      // Thick and wild, wider than the head.
      case 'rebel': return [[path('M 40 60 L 28 74 L 38 82 L 28 100 L 42 104 L 38 122 L 56 116 L 144 116 L 162 122 L 158 104 L 172 100 L 162 82 L 172 74 L 160 60 Z')],
        [path('M 46 104 L 34 78 L 42 70 L 34 50 L 52 48 L 54 28 L 72 34 L 82 14 L 98 26 L 114 12 L 124 30 L 144 24 L 148 44 L 166 48 L 158 68 L 166 78 L 154 104 L 146 78 L 136 86 L 128 66 L 114 80 L 104 62 L 92 80 L 80 64 L 70 86 L 58 76 Z'), strands('M 74 58 C 76 46 84 40 90 38 M 118 58 C 120 48 126 42 134 42')]];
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

  /** Where the eyes and mouth sit on the 200 by 200 square: their middles, the eyes' distance apart, sizes and tilt in degrees. */
  function layout(input) {
    const a = sanitize(input);
    return { eyeY: 96 + 2 * a.eyes.y, gap: 40 + 3 * a.eyes.gap, eyeSize: scaleOf(a.eyes.size), eyeTilt: 5 * a.eyes.tilt,
      mouthY: 142 + 2 * a.mouth.y, mouthSize: scaleOf(a.mouth.size) };
  }

  /** The whole face as a tree, on a 200 by 200 square. leave: parts not to draw ('eyes', 'mouth', 'glasses'), for a face that
   * shows them some other way, as Watashiwa's 3D heads do. change: shapes to draw in a part's place, around 0 0: mouth, eyes
   * ([left, right], not mirrored) and cheeks (the same for both). The web's drinks page uses it. */
  function draw(input, { leave = [], change = {} } = {}) {
    const a = sanitize(input), skip = new Set(leave);
    const s = SHAPES[a.face.shape], skin = colorOf(SKIN, a.face.skin), hair = colorOf(HAIR_COLORS, a.hair.color);
    const fav = colorOf(FAVOURITE, a.color);
    const { eyeY, gap, mouthY } = layout(a);
    const browY = eyeY - 18 + 2 * a.brows.y, browGap = gap + 3 * a.brows.gap;
    const noseY = 120 + 2 * a.nose.y;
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
      ...(change.cheeks ? pair(gap / 2 + 6, cheekY, 0, 1, change.cheeks) : []),
      ...(a.extras.freckles ? [-1, 1].flatMap(side => [[-6, -2], [0, 2], [6, -1]].map(([dx, dy]) => circle(100 + side * (gap / 2 + 2 + dx), cheekY + dy, 1.4, darker(skin, 0.35)))) : []),
      ...(a.extras.mole ? [circle(100 + 3 * a.extras.moleX, 130 + 3 * a.extras.moleY, 2.2, darker(skin, 0.55))] : []),
      ...beard(a.extras.beard, hair, s, mouthY),
      g({ transform: `translate(100 ${noseY}) scale(${scaleOf(a.nose.size)})` }, ...noseShape(a.nose.style, skin)),
      ...(skip.has('mouth') ? [] : [g({ transform: `translate(100 ${mouthY}) scale(${scaleOf(a.mouth.size)})` }, ...change.mouth || mouthShape(a.mouth.style, colorOf(LIP_COLORS, a.mouth.color)))]),
      ...(skip.has('eyes') ? [] : change.eyes ? change.eyes.map((kids, i) => g({ transform: `translate(${100 + (i ? gap : -gap) / 2} ${eyeY}) scale(${scaleOf(a.eyes.size)})` }, ...kids)) : pair(gap / 2, eyeY, 5 * a.eyes.tilt, scaleOf(a.eyes.size), eyeShape(a.eyes.style, colorOf(EYE_COLORS, a.eyes.color), darker(skin, 0.06)))),
      ...pair(browGap / 2, browY, 5 * a.brows.tilt, scaleOf(a.brows.size), browShape(a.brows.style, colorOf(HAIR_COLORS, a.brows.color))),
      hairGroup(hairFront),
      ...(skip.has('glasses') ? [] : glasses(a.extras.glasses, colorOf(GLASS_COLORS, a.extras.glassesColor), gap, eyeY, a.eyes.size)),
    ];
  }

  // ---------- writing the tree as text ----------
  const escape = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function toSVG(node) {
    const [tag, attrs, ...kids] = node;
    const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${escape(v)}"`).join('');
    return kids.length ? `<${tag}${a}>${kids.map(toSVG).join('')}</${tag}>` : `<${tag}${a}/>`;
  }

  const api = { layout, SPEC, SHAPES, HAIR, BROWS, EYES, NOSES, MOUTHS, GLASSES, BEARDS, SKIN, HAIR_COLORS, EYE_COLORS, LIP_COLORS, GLASS_COLORS, FAVOURITE,
    NAME_MAX, sanitize, blank, random, draw, toSVG, mix, colorOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Face = api;
})(typeof window !== 'undefined' ? window : globalThis);
