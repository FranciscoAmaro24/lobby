/* The office worker, in eight stages from sober to passed out, and the beers. Drawings only. */
(function () {
  'use strict';
  const INK = '#23202a', SKIN = '#f3cfae', SUIT = '#2f4468', DARK = '#243553', TIE = '#bc002d';
  const line = (d, width = 3, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

  // What changes from stage to stage. The tie goes from the neck, to loose, to around the head.
  const STAGES = [
    { about: 'sober', lean: 0, blush: 0, eyes: 'open', mouth: 'smile', tie: 'neat', arm: 'down' },
    { about: 'cheerful', lean: 0, blush: .3, eyes: 'open', mouth: 'grin', tie: 'neat', arm: 'hold' },
    { about: 'tipsy', lean: 3, blush: .5, eyes: 'happy', mouth: 'grin', tie: 'loose', arm: 'hold' },
    { about: 'merry, with a loose tie', lean: -5, blush: .65, eyes: 'happy', mouth: 'laugh', tie: 'loose', arm: 'cheer' },
    { about: 'drunk, with the tie around the head', lean: 7, blush: .75, eyes: 'half', mouth: 'laugh', tie: 'head', arm: 'cheer' },
    { about: 'very drunk and hiccuping', lean: -10, blush: .85, eyes: 'uneven', mouth: 'wavy', tie: 'head', arm: 'hold', bubbles: true, messy: true },
    { about: 'hardly standing', lean: 15, blush: 1, eyes: 'swirl', mouth: 'wavy', tie: 'head', arm: 'spill', stars: true, messy: true },
    { about: 'passed out', blush: 1, eyes: 'closed', mouth: 'open', tie: 'head', arm: 'down', messy: true, down: true },
  ];

  const swirl = (x, y) => line(`M${x} ${y}c2-3 6 0 4 4s-9 3-9-3 7-10 12-6 5 12-1 15`, 2.2);
  const EYES = {
    open: `<circle cx="136" cy="84" r="4" fill="${INK}"/><circle cx="164" cy="84" r="4" fill="${INK}"/>`,
    happy: line('M129 86q7-9 14 0M157 86q7-9 14 0'),
    half: `<path d="M130 84h12a6 6 0 0 1-12 0zM158 84h12a6 6 0 0 1-12 0z" fill="${INK}"/>${line('M128 83h16M156 83h16')}`,
    uneven: `<circle cx="136" cy="85" r="4.5" fill="${INK}"/>${line('M128 79h15M158 80l11 5-11 5')}`,
    swirl: swirl(134, 84) + swirl(163, 84),
    closed: line('M129 84q7 6 14 0M157 84q7 6 14 0'),
  };
  const MOUTHS = {
    smile: line('M140 105q10 7 20 0'), grin: line('M136 103q14 13 28 0'),
    laugh: `<path d="M135 101h30q-2 18-15 18t-15-18z" fill="#7c1f2b"/><path d="M142 114q8-6 16 0-3 5-8 5t-8-5z" fill="#ee8d91"/>`,
    wavy: line('M134 108q5-7 10 0t10 0 10 0'), open: `<ellipse cx="150" cy="107" rx="7" ry="8" fill="#7c1f2b"/>`,
  };

  /** A mug, 40 by 40, filled from 0 to 1. */
  function mug(level) {
    const top = 34 - 24 * level;
    return `<path d="M27 14h5q5 0 5 5v6q0 5-5 5h-5" fill="none" stroke="#9fb4c0" stroke-width="3"/><path d="M6 7h21v29H6z" fill="#dfeaf0" fill-opacity=".45"/>`
      + (level > 0 ? `<path d="M8 ${top}h17V34H8z" fill="#f2a91c"/><path d="M12 ${top + 3}V32M17 ${top + 3}V32" stroke="#ffd166" stroke-width="${level > .2 ? 2 : 0}"/>
        <path d="M8 ${top + 2}v-3q0-4 4-3 2-4 5-1 4-2 5 1 3 0 3 3v3z" fill="#fffaf0"/>` : '')
      + `<path d="M6 7h21v29H6z" fill="none" stroke="#9fb4c0" stroke-width="2"/>`;
  }
  const held = (x, y, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) translate(-34 -22) scale(1.15)">${mug(turn ? .5 : .9)}</g>`;
  const sleeve = d => line(d, 19, DARK), hand = (x, y) => `<circle cx="${x}" cy="${y}" r="9.5" fill="${SKIN}"/>`;
  const ARMS = {
    down: sleeve('M182 146q12 28 9 58') + hand(191, 215),
    hold: sleeve('M182 146q22 26 24 36l12-16') + held(224, 153) + hand(222, 158),
    cheer: sleeve('M182 146q24-10 34-46') + held(222, 82) + hand(219, 90),
    spill: sleeve('M182 146q24 8 40 28') + held(230, 180, 70) + `<path d="M243 190q5 9 0 14-6-3 0-14zM256 200q5 9 0 14-6-3 0-14z" fill="#f2a91c"/>` + hand(226, 178),
  };

  function person(s) {
    const tie = s.tie === 'neat' ? `<path d="M145 133h10l-3 9 6 38-8 9-8-9 6-38z" fill="${TIE}"/>`
      : s.tie === 'loose' ? `<path d="M137 137l13 12 13-12" fill="none" stroke="${TIE}" stroke-width="4"/><path d="M146 148l10 2-1 8 9 34-8 8-8-8 1-35z" fill="${TIE}"/>` : '';
    const band = s.tie === 'head' ? `<path d="M110 66q40-13 80 0v9q-40-13-80 0z" fill="${TIE}"/><path d="M188 68l19 14-7 5 4 22-10-3-9-32z" fill="${TIE}"/>` : '';
    const messy = s.messy ? line('M132 34l-7-12M148 30l2-14M165 34l10-11', 5) : '';
    return `
      <path d="M127 208h21l-2 74h-20zM152 208h21l1 74h-20z" fill="${DARK}"/>
      <path d="M118 290q0-11 14-11h15v11zM153 290v-11h15q14 0 14 11z" fill="${INK}"/>
      ${sleeve('M118 146q-12 28-9 58')}${hand(109, 215)}
      <path d="M134 128h32q22 4 24 22l-4 68h-72l-4-68q2-18 24-22z" fill="${SUIT}"/>
      <path d="M134 128h32l-16 60z" fill="#fff"/>${tie}
      ${line('M134 128l-8 18 9 5-4 6 19 33 19-33-4-6 9-5-8-18', 2, DARK)}<path d="M150 192v25" stroke="${DARK}" stroke-width="2"/>
      <path d="M141 116h18v14q-9 8-18 0z" fill="#e4b994"/>
      <circle cx="111" cy="86" r="8" fill="${SKIN}"/><circle cx="189" cy="86" r="8" fill="${SKIN}"/>
      <path d="M112 74q0-36 38-36t38 36v14q0 36-38 36t-38-36z" fill="${SKIN}"/>
      <path d="M108 78q-6-50 42-50t42 50l-6 2q-2-15-9-22-18 6-36 1l3 7q-14-2-21-6-7 8-9 20z" fill="${INK}"/>${messy}${band}
      <g fill="#e8485a" opacity="${s.blush * .6}"><ellipse cx="127" cy="98" rx="10" ry="6"/><ellipse cx="173" cy="98" rx="10" ry="6"/>${s.blush > .8 ? '<ellipse cx="150" cy="95" rx="6" ry="4"/>' : ''}</g>
      ${line('M149 90q-3 5 2 6', 2, '#c98f69')}${EYES[s.eyes]}${MOUTHS[s.mouth]}${ARMS[s.arm]}`;
  }
  const star = (x, y) => `<path d="M${x} ${y - 9}l3 6 6 1-5 4 2 7-6-4-6 4 2-7-5-4 6-1z" fill="#f2a91c"/>`;

  function draw(stage) {
    const s = STAGES[stage];
    const body = s.down ? `<g transform="translate(305 85) rotate(90)">${person(s)}</g><g transform="translate(132 147)">${mug(0)}</g>` // on the floor, with the empty mug on top
      : `<g transform="rotate(${s.lean} 150 290)">${person(s)}${s.stars ? star(105, 22) + star(150, 4) + star(195, 22) : ''}</g>`;
    const bubbles = s.bubbles ? '<g fill="#fff" stroke="#9fb4c0" stroke-width="2"><circle cx="150" cy="40" r="6"/><circle cx="166" cy="24" r="9"/><circle cx="188" cy="32" r="4"/></g>' : '';
    return `<svg viewBox="0 0 300 300" role="img" aria-label="An office worker, ${s.about}"><path d="M0 0h300v300H0z" fill="#fbf4e8"/><circle cx="150" cy="140" r="${s.down ? 90 : 118}" fill="#f0a9b4"/><path d="M0 284h300v16H0z" fill="#d9cdbb"/>${body}${bubbles}${s.down
      ? `<g fill="${INK}" font-family="sans-serif" font-weight="700"><text x="222" y="150" font-size="22">z</text><text x="240" y="122" font-size="30">z</text><text x="262" y="88" font-size="40">z</text></g>` : ''}</svg>`;
  }
  const beer = level => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${mug(level)}</svg>`)}`;
  /** Seven equal steps from 0 to 12 beers; more than 12 is passed out. */
  const stageOf = beers => (beers > 12 ? 7 : Math.min(6, Math.floor(Math.max(0, beers) / 12 * 7)));
  window.Drinks = { draw, beer, mug, stageOf };
})();
