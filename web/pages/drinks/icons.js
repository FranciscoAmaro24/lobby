/* Icons for drinks, 40 by 40, drawn in the same way as the beer mug in person.js. */
(function () {
  'use strict';
  const EDGE = '#8fa5b2';
  /** A glass: what is in it, then its outline, then anything on top. */
  const glass = (outline, liquid, color, more = '') => `<path d="${liquid}" fill="${color}"/><path d="${outline}" fill="#dfeaf0" fill-opacity=".3" stroke="${EDGE}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${more}`;
  const solid = (d, color, more = '') => `<path d="${d}" fill="${color}" stroke="${EDGE}" stroke-width="1.5" stroke-linejoin="round"/>${more}`;
  const line = (d, color, width = 2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  const label = (x, y, w, h, color = '#fffaf0') => `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${color}"/>`;
  const ice = (x, y) => `<path d="M${x} ${y}h7v7h-7z" fill="#fff" fill-opacity=".75" transform="rotate(12 ${x} ${y})"/>`;
  const wine = color => glass('M12 5h16q3 17-8 18-11-1-8-18zM20 23v11M13 35h14', 'M12 12h16q0 10-8 11-8-1-8-11z', color);
  const bottle = (color, cap, tag) => solid('M17 4h6v9q5 3 5 8v15H12V21q0-5 5-8z', color, label(17, 3, 6, 4, cap) + label(12.8, 22, 14.4, 8, tag));
  const can = (color, tag) => solid('M12 7l2-3h12l2 3v27l-2 3H14l-2-3z', color, line('M12.8 7.5h14.4M12.8 33.5h14.4', '#dfe7ec', 1.5) + label(12.8, 15, 14.4, 9, tag));
  const cup = (color, more = '') => glass('M9 13h19v14q0 7-7 7h-5q-7 0-7-7zM28 16h2q5 0 5 5t-5 5h-2', 'M10 17h17v10q0 6-6 6h-5q-6 0-6-6z', color, more);
  const steam = line('M14 9q-2-2 0-4M19 9q-2-2 0-4M24 9q-2-2 0-4', EDGE, 1.5);

  const ICONS = {
    beer: ['Beer mug', window.Drinks.mug(1)],
    pint: ['Pint', glass('M11 5h18l-3 31H14z', 'M11.8 12h16.4l-2.2 23H14z', '#f2a91c', '<path d="M11.2 7h17.6l-.6 6H11.8z" fill="#fffaf0"/>')],
    stout: ['Stout', glass('M11 5h18l-3 31H14z', 'M11.8 12h16.4l-2.2 23H14z', '#2b1a14', '<path d="M11.2 7h17.6l-.6 5H11.7z" fill="#ead9bd"/>')],
    beerbottle: ['Beer bottle', bottle('#8a4b1f', '#f2a91c', '#fffaf0')],
    can: ['Beer can', can('#c9d3d9', '#bc002d')],
    sake: ['Sake cup and flask', solid('M9 5h8l-1 6q6 5 6 13 0 8-3 11H7q-3-3-3-11 0-8 6-13z', '#f7f3ea', line('M6 24h14', '#2f6fa8') + line('M6 27h14', '#2f6fa8', 1)) + solid('M24 25h13q0 8-4 10h-5q-4-2-4-10z', '#f7f3ea', line('M26 28h9', '#2f6fa8', 1.5))],
    masu: ['Sake in a box', solid('M6 17h28l-2 18H8z', '#d9a866', line('M8 23h24', '#b5823f', 1.5)) + glass('M14 6h12v11H14z', 'M15 9h10v8H15z', '#e9f2f5')],
    sakebottle: ['Sake bottle', bottle('#2f6b4f', '#bc002d', '#fffaf0')],
    soju: ['Soju', bottle('#4faf6d', '#dfe7ec', '#e8f7e6')],
    umeshu: ['Plum wine', glass('M10 9h20l-2 26H12z', 'M11 17h18l-1.4 17H12.4z', '#e2a13a', dot(17, 28, 4, '#7f9a3a') + ice(20, 17))],
    shot: ['Shot', glass('M12 12h16l-2 22H14z', 'M12.8 18h14.4l-1.2 13H14z', '#d98a2b')],
    clearshot: ['Clear shot and lime', glass('M12 12h16l-2 22H14z', 'M12.8 18h14.4l-1.2 13H14z', '#cfe6f0', '<path d="M21 11a7 7 0 0 1 13-3z" fill="#7cb342" stroke="#558b2f"/>')],
    jelly: ['Jelly shot', glass('M9 14h22l-4 20H13z', 'M10 18h20l-3 15H13z', '#e8485a', '<path d="M10 18q10-11 20 0z" fill="#f27a88"/>')],
    bomb: ['Bomb', glass('M8 6h24l-3 30H11z', 'M9 15h22l-2 20H11z', '#e0b93a', '<path d="M15 21h10l-1 11h-8z" fill="#5a2a1a" stroke="#dfeaf0" stroke-width="1.5"/>')],
    martini: ['Cocktail', glass('M7 7h26L20 21zM20 21v13M13 35h14', 'M11 11h18l-9 9.5z', '#f58fa0', line('M17 17l12-13', '#c98f69', 1.5) + dot(20, 13, 2.5, '#7f9a3a'))],
    margarita: ['Margarita', glass('M6 8h28q0 8-9 9l-5 6-5-6q-9-1-9-9zM20 23v11M13 35h14', 'M8 11h24q-2 5-8 5.500l-4 5-4-5q-6-.5-8-5.500z', '#a9d86e', line('M6 7h28', '#fff', 2.5))],
    tropical: ['Tropical', glass('M12 9h16q-3 7 0 13 1 9-8 10-9-1-8-10 3-6 0-13zM20 32v3M14 36h12', 'M13 13h14q-2 5 0 9 1 8-7 9-8-1-7-9 2-4 0-9z', '#ff9f43', '<path d="M13 22q-1 8 7 9 8-1 7-9z" fill="#e8485a"/>' + line('M22 12l5-9', '#c98f69', 1.5) + '<path d="M19 6q7-7 15 1z" fill="#bc002d"/>')],
    coconut: ['Coconut', `${dot(20, 24, 13, '#7a4a2b')}<ellipse cx="20" cy="15" rx="10" ry="4" fill="#fffaf0"/>${line('M22 15l5-12 5 1', '#e8485a', 2.5)}`],
    highball: ['Highball', glass('M12 5h16v31H12z', 'M13 11h14v24H13z', '#f3cf7a', ice(15, 13) + ice(19, 22) + line('M22 15l4-13', '#bc002d', 2))],
    lemonsour: ['Lemon sour', glass('M12 5h16v31H12z', 'M13 11h14v24H13z', '#f7f0b0', ice(15, 23) + '<circle cx="28" cy="9" r="6" fill="#ffd84d" stroke="#e0b100" stroke-width="1.5"/>' + line('M28 5v8M24 9h8', '#fff8d0', 1))],
    whisky: ['Whisky', glass('M8 11h24l-2 24H10z', 'M9 21h22l-1.200 13H10z', '#c9741f', ice(13, 18) + ice(21, 20))],
    whiskybottle: ['Whisky bottle', solid('M17 4h6v8h5q3 0 3 3v21H9V15q0-3 3-3h5z', '#b5651d', label(17, 3, 6, 4, '#23202a') + label(10, 20, 20, 9))],
    red: ['Red wine', wine('#8e1b34')], white: ['White wine', wine('#f0dd8a')], rose: ['Rosé', wine('#f4a3a8')],
    winebottle: ['Wine bottle', bottle('#24402f', '#8e1b34', '#fffaf0')],
    bubbly: ['Sparkling wine', glass('M15 4h10q2 18-5 21-7-3-5-21zM20 25v10M14 36h12', 'M15 9h10q1 13-5 15-6-2-5-15z', '#f5d565', dot(19, 18, 1, '#fff') + dot(21, 14, 1, '#fff') + dot(19, 11, 1, '#fff'))],
    chuhai: ['Canned cocktail', can('#f58fa0', '#fffaf0')],
    hot: ['Hot drink', cup('#c98a4b', steam)], tea: ['Green tea', cup('#a4bf5b', steam)],
    milk: ['Creamy drink', glass('M8 11h24l-2 24H10z', 'M9 18h22l-1.400 16H10.400z', '#e6cdb0', ice(13, 16) + '<path d="M10 28h20l-.5 6H10.500z" fill="#5a3522"/>')],
    soda: ['Soft drink', glass('M11 9h18l-2 27H13z', 'M12 15h16l-1.600 20H13.500z', '#4a2418', ice(15, 17) + line('M21 16l4-13', '#e8485a', 2.5))],
    water: ['Water', glass('M11 7h18l-2 29H13z', 'M12 15h16l-1.500 20H13.500z', '#8ecbea')],
  };
  const inner = id => (Object.hasOwn(ICONS, id) ? ICONS[id][1] : ICONS.beer[1]);
  window.DrinkIcons = { all: Object.entries(ICONS).map(([id, [name]]) => ({ id, name })), svg: id => `<svg viewBox="0 0 40 40" aria-hidden="true">${inner(id)}</svg>` };
})();
