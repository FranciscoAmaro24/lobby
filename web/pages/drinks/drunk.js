/* Someone's own face, from sober (0) to passed out (7). It stays theirs: only the eyes, mouth and cheeks change, and a tie goes on. */
(function () {
  'use strict';
  const Face = window.Face, INK = '#2b2220', TIE = '#bc002d', DARK = '#4a1f1c';
  const path = (d, attrs) => ['path', { d, ...attrs }];
  const line = (d, width = 2.8, color = INK) => path(d, { fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const ball = r => [['circle', { cx: 0, cy: 0, r, fill: '#fff' }]];
  const swirl = [...ball(11), line('M 0 0 C 2 -3 5 0 3 3 C 0 7 -6 4 -5 -1 C -4 -8 6 -9 8 -2 C 10 5 4 10 -2 9', 2)];
  const shut = [line('M -9 -1 C -5 6 5 6 9 -1')];
  const wavy = [line('M -16 1 C -12 -6 -8 -6 -5 1 C -2 7 2 7 5 1 C 8 -6 12 -6 16 1', 3, DARK)];

  // eyes and mouth: another style of the face itself, or else shapes of our own (change).
  const STAGES = [
    { about: 'sober' },
    { about: 'cheerful', blush: .3 },
    { about: 'tipsy', blush: .45, mouth: 'grin' },
    { about: 'merry', blush: .55, eyes: 'happy', mouth: 'laugh', lean: -4 },
    { about: 'drunk', blush: .65, eyes: 'sleepy', mouth: 'laugh', lean: 6, tie: true },
    { about: 'very drunk', blush: .75, lean: -10, tie: true, bubbles: true, change: { mouth: wavy, eyes: [[['ellipse', { cx: 0, cy: 0, rx: 10, ry: 10, fill: '#fff', stroke: INK, 'stroke-width': 1.6 }], ['circle', { cx: 3, cy: 3, r: 4, fill: INK }]], [line('M 8 -6 L -7 0 L 8 6')]] } },
    { about: 'hardly standing', blush: .85, lean: 15, tie: true, stars: true, change: { mouth: wavy, eyes: [swirl, swirl] } },
    { about: 'passed out', blush: .85, tie: true, down: true, change: { mouth: [['ellipse', { cx: 0, cy: 1, rx: 7, ry: 8, fill: DARK }]], eyes: [shut, shut] } },
  ];

  /** A tie around the head, as wide as this head is, with its ends hanging at the side. */
  function band(face) {
    const r = Face.SHAPES[face.face.shape].rx + 1, L = 100 - r * .93, R = 100 + r * .93;
    return ['g', {}, path(`M ${R - 4} 72 L ${R + 16} 90 L ${R + 9} 94 L ${R + 14} 124 L ${R + 3} 119 L ${R - 5} 82 Z`, { fill: '#96001f' }),
      path(`M ${L} 72 C ${L + 24} 58 ${R - 24} 58 ${R} 72 L ${R + 2} 84 C ${R - 24} 69 ${L + 24} 69 ${L - 2} 84 Z`, { fill: TIE })];
  }
  const star = (x, y) => path(`M ${x} ${y - 11} l 3.500 7 l 7.500 1 l -5.500 5 l 1.500 8 l -7 -4 l -7 4 l 1.500 -8 l -5.500 -5 l 7.500 -1 Z`, { fill: '#f2a91c', stroke: '#fff', 'stroke-width': 1.5 });
  const bubble = (cx, cy, r) => ['circle', { cx, cy, r, fill: '#fff', stroke: '#8fa5b2', 'stroke-width': 2 }];
  const zed = (x, y, s) => line(`M ${x} ${y} h ${s} l ${-s} ${s} h ${s}`, s / 5);

  function draw(input, stage) {
    const s = STAGES[stage], face = Face.sanitize(input);
    if (s.eyes) face.eyes.style = s.eyes;
    if (s.mouth) face.mouth.style = s.mouth;
    const cheeks = s.blush && [['ellipse', { cx: 0, cy: 0, rx: 13, ry: 8, fill: '#ef4a60', opacity: s.blush }]];
    const [tag, attrs, back, ...person] = Face.draw(face, { change: { ...s.change, cheeks } });
    if (s.tie) person.push(band(face));
    // The picture ends at the shoulders, so there is more of them for when someone leans.
    if (s.lean || s.down) person.unshift(['rect', { x: 24, y: 198, width: 152, height: 160, fill: Face.colorOf(Face.FAVOURITE, face.color) }]);
    const pose = s.down ? 'translate(112 124) rotate(82) scale(.86) translate(-100 -108)' : `rotate(${s.lean || 0} 100 190)`;
    return [tag, { ...attrs, role: 'img', 'aria-label': s.about }, back, ['g', { transform: pose }, ...person],
      ...(s.bubbles ? [bubble(146, 48, 6), bubble(162, 30, 9), bubble(182, 16, 6)] : []),
      ...(s.stars ? [star(60, 30), star(100, 16), star(176, 28)] : []),
      ...(s.down ? [zed(118, 40, 12), zed(140, 22, 17), zed(168, 6, 23)] : [])];
  }
  window.Drunk = { svg: (face, stage) => Face.toSVG(draw(face, stage)) };
})();
