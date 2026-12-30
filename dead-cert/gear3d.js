/* How the prizes look (prizes.js): what a person has on or in their hand, and the things one can put down. Built like everything else
   here, from simple solids melted into one mesh for each part that moves. A figure looks towards +z; so does a tool. */
(root => {
  'use strict';
  const T = root.THREE, K = root.Kit3D, { box, ball, post, limb, joint } = K, H = 0.31, PI = Math.PI, SIDES = [-1, 1];
  const RED = '#d3222a', GOLD = '#f0c23a', BLACK = '#1c1c22', WOOD = '#7a5637', IRON = '#55565e', WHITE = '#f6f4ec', ORANGE = '#f07a1c', HAY = '#e0bf62', TIN = '#b9bec6';
  const COLOURS = ['#d3222a', '#f4c61e', '#1f4fb4', '#16844a', '#c4457a', '#ee7a1d'];

  const coffin = (g, by = 1) => { for (const [x, w, d] of [[-0.62, 0.86, 0.56], [0.12, 0.7, 0.8], [0.76, 0.58, 0.6]]) box(g, [w * by, 0.5 * by, d * by], [x * by, -0.04 * by, 0], WOOD); for (const [x, w, d] of [[-0.62, 0.88, 0.6], [0.12, 0.72, 0.84], [0.76, 0.6, 0.64]]) box(g, [w * by, 0.07 * by, d * by], [x * by, 0.25 * by, 0], '#5e3f27'); box(g, [0.6 * by, 0.03 * by, 0.07 * by], [0.1 * by, 0.3 * by, 0], GOLD); box(g, [0.07 * by, 0.03 * by, 0.3 * by], [0.22 * by, 0.3 * by, 0], GOLD); };
  const horse = (g, colour, mane = colour) => { // small and simple, 1 m long, standing on y 0, looking towards +x
    ball(g, [0.36, 0.17, 0.15], [0, 0.55, 0], colour); limb(g, [0.26, 0.6, 0], [0.42, 0.9, 0], 0.11, 0.075, colour); limb(g, [0.4, 0.92, 0], [0.62, 0.8, 0], 0.085, 0.055, colour); limb(g, [0.22, 0.72, 0], [0.36, 1, 0], 0.04, 0.04, mane, 5); limb(g, [-0.34, 0.6, 0], [-0.52, 0.3, 0], 0.05, 0.02, mane, 5);
    for (const s of SIDES) { for (const x of [0.22, -0.24]) limb(g, [x, 0.5, s * 0.08], [x + 0.02, 0, s * 0.08], 0.05, 0.035, colour, 6); post(g, 0.001, 0.025, 0.09, [0.38, 1.02, s * 0.045], colour, null, 5); ball(g, [0.018, 0.022, 0.012], [0.47, 0.92, s * 0.072], BLACK, null, 6); }
  };
  const balloon = (g, at, colour, from) => { ball(g, [0.17, 0.2, 0.17], at, colour, null, 12); post(g, 0.001, 0.03, 0.04, [at[0], at[1] - 0.21, at[2]], colour, null, 6); limb(g, from, [at[0], at[1] - 0.22, at[2]], 0.005, 0.005, WHITE, 3); };

  // ---------- in the hand: the grip is at 0, and forward is +z ----------
  const TOOLS = {
    pan(g) { limb(g, [0, 0, -0.12], [0, 0, 0.32], 0.028, 0.022, BLACK, 7); post(g, 0.21, 0.17, 0.07, [0, 0, 0.52], '#33343a', null, 16); post(g, 0.18, 0.18, 0.01, [0, 0.032, 0.52], '#4b4c54', null, 16); ball(g, [0.09, 0.012, 0.08], [0.02, 0.042, 0.54], WHITE, null, 9); ball(g, [0.035, 0.02, 0.035], [0.02, 0.05, 0.54], '#f4b61e', null, 8); },
    baguette(g) { ball(g, [0.06, 0.055, 0.62], [0, 0, 0.42], '#c98b3f', null, 10); for (let k = 0; k < 5; k++) box(g, [0.075, 0.012, 0.03], [0, 0.05 - Math.abs(k - 2) * 0.004, 0.1 + k * 0.16], '#f0d49a', [0, 0.5, 0]); },
    balloons(g) { post(g, 0.055, 0.055, 0.42, [0, 0.02, 0.12], RED, [PI / 2, 0, 0], 12); post(g, 0.012, 0.012, 0.2, [0, 0.02, -0.18], TIN, [PI / 2, 0, 0], 6); box(g, [0.2, 0.03, 0.03], [0, 0.02, -0.28], BLACK); post(g, 0.012, 0.03, 0.09, [0, 0.02, 0.37], TIN, [PI / 2, 0, 0], 8); ball(g, [0.09, 0.09, 0.11], [0, 0.03, 0.5], '#f4c61e'); },
    glove(g) { box(g, [0.1, 0.12, 0.3], [0, 0, 0], IRON); for (let k = 0; k < 6; k++) post(g, 0.055, 0.055, 0.012, [0, 0, 0.19 + k * 0.035], TIN, [PI / 2, k % 2 ? 0.3 : -0.3, 0], 10); ball(g, [0.12, 0.12, 0.13], [0, 0.01, 0.5], RED); ball(g, [0.045, 0.05, 0.08], [0.1, 0.05, 0.45], RED); post(g, 0.08, 0.08, 0.05, [0, 0, 0.39], WHITE, [PI / 2, 0, 0], 12); },
    blower(g) { box(g, [0.2, 0.2, 0.34], [0, 0, 0], ORANGE); box(g, [0.05, 0.05, 0.24], [0, 0.17, 0], BLACK); for (const z of [-0.1, 0.1]) box(g, [0.05, 0.1, 0.04], [0, 0.12, z], BLACK); post(g, 0.05, 0.08, 0.6, [0, -0.02, 0.44], BLACK, [PI / 2, 0, 0], 12); post(g, 0.065, 0.055, 0.08, [0, -0.02, 0.74], '#3a3b42', [PI / 2, 0, 0], 12); },
    beam(g) { box(g, [0.13, 0.14, 0.42], [0, 0, 0.05], '#e9e6da'); box(g, [0.14, 0.05, 0.3], [0, 0.08, 0.02], '#3a3b42'); post(g, 0.075, 0.075, 0.1, [0, 0, 0.3], '#3a3b42', [PI / 2, 0, 0], 12); for (const a of [0, 2.09, 4.19]) limb(g, [Math.sin(a) * 0.06, Math.cos(a) * 0.06, 0.32], [Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0.52], 0.018, 0.01, TIN, 5); ball(g, [0.045, 0.045, 0.045], [0, 0, 0.42], K.glow('#7fe3ff'), null, 8); box(g, [0.02, 0.05, 0.2], [0.07, 0, 0.05], K.glow('#7fe3ff')); },
    cannon(g) { post(g, 0.13, 0.1, 0.55, [0, 0.02, 0.18], '#c4457a', [PI / 2, 0, 0], 14); for (const [z, c] of [[-0.02, '#f4c61e'], [0.16, WHITE], [0.34, '#1f4fb4']]) post(g, 0.128, 0.122, 0.05, [0, 0.02, z], c, [PI / 2, 0, 0], 14); post(g, 0.1, 0.1, 0.01, [0, 0.02, 0.457], BLACK, [PI / 2, 0, 0], 14); box(g, [0.05, 0.16, 0.06], [0, -0.13, 0], WOOD); },
    launcher(g) { post(g, 0.09, 0.09, 0.95, [0, 0.05, 0.2], '#47683a', [PI / 2, 0, 0], 12); post(g, 0.12, 0.09, 0.1, [0, 0.05, 0.7], '#33502a', [PI / 2, 0, 0], 12); post(g, 0.09, 0.13, 0.12, [0, 0.05, -0.32], '#33502a', [PI / 2, 0, 0], 12); box(g, [0.05, 0.16, 0.06], [0, -0.1, 0.02], BLACK); box(g, [0.03, 0.1, 0.1], [0.1, 0.15, 0.2], BLACK); limb(g, [0, 0.05, 0.6], [0, 0.05, 0.92], 0.065, 0.01, ORANGE, 9); },
  };
  // ---------- on the head: 0 is the middle of the head, which is 0.62 wide ----------
  const HATS = {
    'cone-hat'(g) { box(g, [0.86, 0.05, 0.86], [0, H + 0.05, 0], ORANGE); post(g, 0.05, 0.3, 0.72, [0, H + 0.43, 0], ORANGE, null, 14); post(g, 0.135, 0.2, 0.18, [0, H + 0.46, 0], WHITE, null, 14); },
    bucket(g) { post(g, 0.4, 0.5, 0.56, [0, H - 0.02, 0], TIN, null, 16); post(g, 0.51, 0.51, 0.04, [0, H - 0.29, 0], '#8b919b', null, 16); for (const s of SIDES) limb(g, [s * 0.46, H - 0.12, 0], [s * 0.34, H - 0.42, 0.42], 0.015, 0.015, '#8b919b', 5); limb(g, [-0.34, H - 0.42, 0.42], [0.34, H - 0.42, 0.42], 0.015, 0.015, '#8b919b', 5); },
    saucepan(g) { post(g, 0.44, 0.46, 0.34, [0, H + 0.08, 0], '#8b919b', null, 16); post(g, 0.45, 0.45, 0.03, [0, H + 0.25, 0], '#6c727c', null, 16); limb(g, [0.42, H + 0.02, 0], [1, H + 0.08, 0], 0.035, 0.045, BLACK, 7); },
    'jockey-cap'(g) { ball(g, [0.42, 0.3, 0.42], [0, H + 0.02, 0], RED, null, 14); box(g, [0.5, 0.04, 0.3], [0, H + 0.02, 0.48], WHITE); ball(g, [0.05, 0.04, 0.05], [0, H + 0.32, 0], WHITE, null, 6); },
    wreath(g) { for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2; ball(g, [0.12, 0.09, 0.12], [Math.sin(a) * 0.42, H + 0.08, Math.cos(a) * 0.42], k % 2 ? '#2f6b35' : '#3f8443', null, 6); if (k % 3 === 0) ball(g, [0.07, 0.06, 0.07], [Math.sin(a) * 0.48, H + 0.14, Math.cos(a) * 0.48], '#f3eef8', null, 6); } box(g, [0.3, 0.16, 0.02], [0, H + 0.02, 0.56], WHITE); box(g, [0.2, 0.03, 0.01], [0, H + 0.03, 0.575], BLACK); },
    'horse-head'(g) { const c = '#a8683a'; ball(g, [0.46, 0.52, 0.5], [0, 0.04, -0.04], c, null, 12); limb(g, [0, 0.12, 0.2], [0, -0.16, 0.78], 0.32, 0.2, c, 10); ball(g, [0.21, 0.17, 0.14], [0, -0.18, 0.8], '#e8cfa6', null, 10); for (const s of SIDES) { ball(g, [0.05, 0.09, 0.07], [s * 0.33, 0.2, 0.32], WHITE, null, 8); ball(g, [0.03, 0.05, 0.04], [s * 0.37, 0.2, 0.35], BLACK, null, 6); post(g, 0.01, 0.09, 0.28, [s * 0.22, 0.62, -0.05], c, [0, 0, -s * 0.15], 6); ball(g, [0.03, 0.03, 0.02], [s * 0.08, -0.15, 0.94], BLACK, null, 6); } for (let k = 0; k < 6; k++) box(g, [0.1, 0.2, 0.16], [0, 0.6 - k * 0.15, -0.26 - Math.sin(k / 5 * PI) * 0.26], '#3b2a23', [k * 0.25, 0, 0]); },
    'tiny-horse'(g) { const c = joint(g, [0, H + 0.08, 0]); c.rotation.y = -PI / 2; c.scale.setScalar(0.75); horse(c, '#e6e0d6', '#c4457a'); },
  };
  const FACES = { // the front of the head is at z 0.31
    'carrot-nose'(g) { limb(g, [0, -0.03, H], [0, -0.06, H + 0.42], 0.07, 0.012, ORANGE, 9); },
    moustache(g) { for (const s of SIDES) { limb(g, [0, -0.09, H + 0.05], [s * 0.16, -0.11, H + 0.05], 0.05, 0.035, '#3b2a23', 7); limb(g, [s * 0.16, -0.11, H + 0.05], [s * 0.27, -0.02, H + 0.05], 0.035, 0.01, '#3b2a23', 7); } },
    'red-blue'(g) { box(g, [0.62, 0.2, 0.02], [0, 0.03, H + 0.04], WHITE); for (const s of SIDES) { box(g, [0.2, 0.13, 0.02], [s * 0.15, 0.03, H + 0.052], s < 0 ? RED : '#1fa6d8'); box(g, [0.02, 0.05, 0.36], [s * 0.325, 0.05, H - 0.13], WHITE); } },
    patch(g) { box(g, [0.19, 0.17, 0.03], [0.14, 0.03, H + 0.04], BLACK); box(g, [0.68, 0.035, 0.68], [0, 0.14, 0], BLACK, [0, 0, -0.16]); },
  };
  const BACKS = { // 0 is between the shoulders; the back is at z -0.21
    'hay-pack'(g) { box(g, [0.75, 0.55, 0.4], [0, -0.3, -0.42], HAY); for (const y of [-0.15, -0.45]) box(g, [0.77, 0.03, 0.42], [0, y, -0.42], '#b04a2a'); },
    bunch(g) { for (const [k, [x, y, z]] of [[-0.25, 0.75, -0.4], [0.22, 0.85, -0.45], [0, 1.1, -0.35], [-0.12, 0.7, -0.7], [0.32, 1.12, -0.65]].entries()) balloon(g, [x, y, z], COLOURS[k], [0, -0.1, -0.23]); },
    'coffin-pack'(g) { const c = joint(g, [0, -0.15, -0.42]); c.rotation.set(-PI / 2, 0, PI / 2); coffin(c, 0.78); },
    'rocket-pack'(g) { for (const s of SIDES) { const x = s * 0.17; post(g, 0.13, 0.13, 0.6, [x, -0.3, -0.36], RED, null, 12); post(g, 0.005, 0.13, 0.24, [x, 0.12, -0.36], WHITE, null, 12); post(g, 0.08, 0.13, 0.12, [x, -0.66, -0.36], IRON, null, 12); box(g, [0.03, 0.2, 0.16], [x + s * 0.14, -0.5, -0.36], WHITE); } },
    'gold-wings'(g) { for (const s of SIDES) for (let k = 0; k < 5; k++) box(g, [0.75 - k * 0.1, 0.12, 0.03], [s * (0.45 - k * 0.03), 0.2 - k * 0.13, -0.27 - k * 0.02], k % 2 ? '#e0a92a' : GOLD, [0, s * 0.35, s * (0.55 - k * 0.16)]); },
  };
  /** Clothes go over the trunk (0 is its middle, 0.72 high and wide, 0.42 deep) and, with sleeve, over each arm, which hangs down from 0. */
  const shell = (g, colour) => box(g, [0.75, 0.74, 0.45], [0, 0, 0], colour), sleeve = colour => a => box(a, [0.23, 0.66, 0.25], [0, -0.3, 0], colour);
  const BODIES = {
    'hi-vis': [g => { shell(g, '#d8f02a'); for (const y of [-0.05, -0.22]) box(g, [0.77, 0.07, 0.47], [0, y, 0], '#e4e7ea'); for (const s of SIDES) box(g, [0.07, 0.4, 0.47], [s * 0.2, 0.18, 0], '#e4e7ea'); }],
    silks: [g => { shell(g, RED); for (const y of [-0.24, 0, 0.24]) box(g, [0.77, 0.1, 0.47], [0, y, 0], WHITE); }, a => { sleeve(RED)(a); for (const y of [-0.1, -0.35]) box(a, [0.24, 0.1, 0.26], [0, y, 0], WHITE); }],
    mourning: [g => { shell(g, BLACK); box(g, [0.24, 0.5, 0.02], [0, 0.12, 0.226], WHITE); box(g, [0.07, 0.42, 0.02], [0, 0.1, 0.238], BLACK); box(g, [0.12, 0.07, 0.02], [0.22, 0.15, 0.232], WHITE); }, sleeve(BLACK)],
    'barrel-suit': [g => { post(g, 0.5, 0.44, 0.42, [0, -0.02, 0], '#a8713f', null, 14); post(g, 0.44, 0.5, 0.42, [0, -0.42, 0], '#a8713f', null, 14); for (const [y, r] of [[0.14, 0.485], [-0.22, 0.515], [-0.58, 0.465]]) post(g, r, r, 0.06, [0, y, 0], IRON, null, 14); for (const s of SIDES) for (const z of SIDES) limb(g, [s * 0.25, 0.14, z * 0.36], [s * 0.25, 0.42, 0], 0.03, 0.03, '#5a4632', 5); }],
    'gold-silks': [g => { shell(g, GOLD); for (const [x, y] of [[-0.2, 0.2], [0.2, 0.2], [0, 0], [-0.2, -0.2], [0.2, -0.2]]) box(g, [0.12, 0.12, 0.48], [x, y, 0], '#fff0b8', [0, 0, PI / 4]); }, a => { sleeve(GOLD)(a); box(a, [0.24, 0.08, 0.26], [0, -0.5, 0], '#fff0b8'); }],
  };

  // ---------- things to put down: 0 is the middle, sizes as in toys.js ----------
  const THINGS = {
    cone(g) { box(g, [0.5, 0.05, 0.5], [0, -0.35, 0], ORANGE); post(g, 0.04, 0.2, 0.7, [0, 0.02, 0], ORANGE, null, 12); post(g, 0.095, 0.142, 0.18, [0, 0.03, 0], WHITE, null, 12); },
    bale(g) { box(g, [1.2, 0.7, 0.75], [0, 0, 0], HAY); for (const x of [-0.32, 0.32]) box(g, [0.03, 0.715, 0.765], [x, 0, 0], '#b04a2a'); for (let k = 0; k < 9; k++) box(g, [0.2, 0.02, 0.02], [Math.sin(k * 5) * 0.45, 0.355, Math.cos(k * 3) * 0.3], '#f0d88a', [0, k, 0]); },
    crate(g) { box(g, [0.84, 0.84, 0.84], [0, 0, 0], '#b58a55'); for (const x of SIDES) for (const y of SIDES) { box(g, [0.9, 0.1, 0.1], [0, x * 0.4, y * 0.4], '#8a6238'); box(g, [0.1, 0.9, 0.1], [x * 0.4, 0, y * 0.4], '#8a6238'); box(g, [0.1, 0.1, 0.9], [x * 0.4, y * 0.4, 0], '#8a6238'); } },
    bathtub(g) { box(g, [1.6, 0.08, 0.7], [0, -0.24, 0], WHITE); for (const s of SIDES) { box(g, [1.8, 0.55, 0.09], [0, 0.04, s * 0.4], WHITE); box(g, [0.09, 0.55, 0.88], [s * 0.855, 0.04, 0], WHITE); for (const x of SIDES) ball(g, [0.07, 0.07, 0.07], [x * 0.7, -0.3, s * 0.3], GOLD, null, 7); } box(g, [1.62, 0.02, 0.72], [0, 0.16, 0], '#8fd3f0'); limb(g, [0.8, 0.3, 0], [0.62, 0.36, 0], 0.03, 0.025, GOLD, 6); },
    toilet(g) { box(g, [0.5, 0.42, 0.2], [0, 0.22, -0.27], WHITE); box(g, [0.54, 0.05, 0.24], [0, 0.45, -0.255], '#e4e1d6'); post(g, 0.25, 0.14, 0.45, [0, -0.25, 0.06], WHITE, null, 14); post(g, 0.27, 0.27, 0.05, [0, 0, 0.08], '#a8713f', null, 14); post(g, 0.17, 0.17, 0.052, [0, 0.002, 0.09], '#8fd3f0', null, 12); box(g, [0.08, 0.03, 0.03], [0.14, 0.32, -0.155], TIN); },
    duck(g) { ball(g, [0.72, 0.5, 0.58], [-0.03, -0.25, 0], '#f4c61e', null, 16); ball(g, [0.4, 0.38, 0.37], [0.27, 0.36, 0], '#f4c61e', null, 14); ball(g, [0.16, 0.06, 0.18], [0.63, 0.3, 0], ORANGE, null, 9); limb(g, [-0.55, -0.1, 0], [-0.74, 0.2, 0], 0.2, 0.05, '#f4c61e', 8); for (const s of SIDES) { ball(g, [0.05, 0.08, 0.04], [0.53, 0.47, s * 0.21], BLACK, null, 7); ball(g, [0.36, 0.22, 0.1], [-0.12, -0.16, s * 0.54], '#e0ad12', null, 9); } },
    fridge(g) { box(g, [0.85, 1.8, 0.74], [0, 0, -0.03], '#dfe6e8'); for (const [y, h] of [[0.57, 0.6], [-0.31, 1.1]]) { box(g, [0.82, h, 0.05], [0, y, 0.365], WHITE); box(g, [0.04, h * 0.5, 0.05], [-0.33, y, 0.4], TIN); } for (const [x, y, c] of [[0.1, 0.6, ORANGE], [0.25, 0.45, RED], [0.05, 0.05, '#1f4fb4']]) box(g, [0.1, 0.1, 0.02], [x, y, 0.4], c, [0, 0, x * 2]); },
    coffin(g) { coffin(g); },
    piano(g) { box(g, [1.6, 1.3, 0.4], [0, 0, -0.17], '#3a241a'); box(g, [1.6, 0.12, 0.38], [0, -0.05, 0.18], '#3a241a'); box(g, [1.46, 0.03, 0.24], [0, 0.02, 0.22], WHITE); for (let k = 0; k < 14; k++) if (k % 7 !== 2 && k % 7 !== 6) box(g, [0.05, 0.03, 0.14], [-0.63 + k * 0.1, 0.045, 0.17], BLACK); for (const s of SIDES) box(g, [0.1, 0.55, 0.1], [s * 0.74, -0.37, 0.3], '#3a241a'); box(g, [0.7, 0.35, 0.02], [0, 0.35, 0.04], WHITE, [-0.15, 0, 0]); },
    drum(g) { post(g, 0.32, 0.32, 0.95, [0, 0, 0], RED, null, 16); for (const y of [-0.45, -0.15, 0.15, 0.45]) post(g, 0.33, 0.33, 0.04, [0, y, 0], '#a3161c', null, 16); for (const s of SIDES) { box(g, [0.34, 0.22, 0.02], [0, 0, s * 0.32], '#f4c61e'); box(g, [0.05, 0.12, 0.02], [0, 0.02, s * 0.332], BLACK); box(g, [0.05, 0.03, 0.02], [0, -0.07, s * 0.332], BLACK); } },
    statue(g) { box(g, [1.4, 0.35, 0.6], [0, -0.77, 0], '#8d8f96'); box(g, [0.6, 0.15, 0.02], [0, -0.77, 0.31], GOLD); const c = joint(g, [-0.05, -0.6, 0]); c.scale.setScalar(1.45); horse(c, GOLD, '#d9a520'); },
    shell(g) { ball(g, [0.15, 0.15, 0.15], [0, 0, 0], '#c4457a', null, 9); ball(g, [0.1, 0.16, 0.1], [0, 0, 0], '#f4c61e', null, 9); },
    carrot(g) { limb(g, [0, 0, -0.3], [0, 0, 0.42], 0.11, 0.01, ORANGE, 9); for (const s of [-1, 0, 1]) limb(g, [0, 0, -0.28], [s * 0.08, 0.03, -0.48], 0.03, 0.01, '#3f8443', 5); },
  };
  const thing = kind => { const g = new T.Group(); THINGS[kind](g); return K.fuse(g); };
  function tool(id) { const g = new T.Group(); TOOLS[id](g); return K.fuse(g); }

  const LOOSE = { bucket: 1.18, saucepan: 1.12, 'jockey-cap': 1.24, wreath: 1.12, 'horse-head': 1.22 }; // room for hair
  /** Dresses a figure (Models.make('person'), its parts melted) in worn, { slot: id }, and takes off what it had on. */
  function wear(m, worn) {
    for (const g of m.gear || []) K.remove(g); m.gear = [];
    const on = (parent, at, build) => { const g = joint(parent, at); g.userData.keep = true; build(g); K.fuse(g); m.gear.push(g); return g; };
    if (HATS[worn.hat]) { const loose = LOOSE[worn.hat] || 1; on(m.head, [0, 0, 0], HATS[worn.hat]).scale.set(loose, 1 + (loose - 1) * 0.5, loose); } if (FACES[worn.face]) on(m.head, [0, 0, 0], FACES[worn.face]); if (BACKS[worn.back]) on(m.inner, [0, 1.15, 0], BACKS[worn.back]);
    if (BODIES[worn.body]) { const [trunk, arm] = BODIES[worn.body]; on(m.inner, [0, 0.86, 0], trunk); if (arm) for (const a of m.arms) on(a, [0, 0, 0], arm); }
    // Held out in front: the arm is lifted (people3d.js), so what points along the arm points ahead.
    if (TOOLS[worn.tool]) on(m.arms[0], [0, -0.66, 0.04], g => { g.rotation.x = PI / 2; TOOLS[worn.tool](g); });
    m.holds = worn.tool || null;
  }
  const api = { TOOLS, HATS, FACES, BACKS, BODIES, THINGS, COLOURS, thing, tool, wear, balloon };
  root.Gear3D = api;
})(window);
