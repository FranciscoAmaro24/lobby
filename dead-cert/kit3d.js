/* What the 3D files share: colours, simple solids, text on a board, and fuse(), which makes one mesh of many so that a phone
   can draw a whole racecourse. A unit is a metre, y is up, the race runs towards +x and lane 0 is the one furthest away. */
(root => {
  'use strict';
  const T = root.THREE, materials = new Map(), v = new T.Vector3(), n = new T.Vector3(), m3 = new T.Matrix3(), m4 = new T.Matrix4(), back = new T.Matrix4();
  const mat = colour => { if (!materials.has(colour)) materials.set(colour, new T.MeshLambertMaterial({ color: colour })); return materials.get(colour); };
  /** A colour that is not dimmed by the dark, for lamps and flames. */
  const glow = colour => { const k = `glow ${colour}`; if (!materials.has(k)) { const m = new T.MeshBasicMaterial({ color: colour }); m.userData.glow = true; materials.set(k, m); } return materials.get(k); };
  /** The same colour, darker (by below 1) or lighter. */
  function shade(hex, by) { const c = parseInt(hex.slice(1), 16), part = s => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * by))); return `#${[16, 8, 0].map(s => part(s).toString(16).padStart(2, '0')).join('')}`; }
  function solid(parent, geometry, at, colour, turn, scale) {
    const m = new T.Mesh(geometry, typeof colour === 'string' ? mat(colour) : colour); m.position.set(...at); if (turn) m.rotation.set(...turn); if (scale) m.scale.set(...scale); parent.add(m); return m;
  }
  const box = (parent, size, at, colour, turn) => solid(parent, new T.BoxGeometry(...size), at, colour, turn);
  /** An egg: radii [x, y, z]. */
  const ball = (parent, radii, at, colour, turn, detail = 12) => solid(parent, new T.SphereGeometry(1, detail, Math.max(6, Math.round(detail * 0.7))), at, colour, turn, radii);
  /** A round post or cone, standing on its middle: radii at the top and the bottom. */
  const post = (parent, top, bottom, high, at, colour, turn, sides = 10) => solid(parent, new T.CylinderGeometry(top, bottom, high, sides), at, colour, turn);
  /** A limb from one point to another, thick at the ends. */
  function limb(parent, from, to, thickFrom, thickTo, colour, sides = 9) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to), m = post(parent, thickTo, thickFrom, a.distanceTo(b), [0, 0, 0], colour, null, sides);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); return m;
  }
  const joint = (parent, at = [0, 0, 0]) => { const g = new T.Group(); g.position.set(...at); parent.add(g); return g; };
  /** A board with words on it, facing +z. high: its height in metres; its width follows the words, up to most. */
  function sign(parent, text, at, { high = 0.4, most = 8, back: ground = '#f6f1e2', ink = '#17171c', weight = 800, turn = null, lit = false, clear = false } = {}) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), px = 64, font = `${weight} 40px system-ui, sans-serif`; g.font = font;
    const wide = Math.min(most / high * px, Math.max(px, g.measureText(text).width + 32)); c.width = Math.ceil(wide); c.height = px;
    if (!clear) { g.fillStyle = ground; g.fillRect(0, 0, c.width, px); } g.font = font; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, px / 2 + 2, c.width - 20);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(high * c.width / px, high), new (lit ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ map, transparent: clear })); m.userData.own = true;
    m.position.set(...at); if (turn) m.rotation.set(...turn); parent.add(m); return m;
  }
  /** Makes one mesh (two, with lamps) of every plain mesh under group, in place. Meshes with a picture, see-through ones, and anything under userData.keep stay. */
  function fuse(group) {
    group.updateMatrixWorld(true); back.copy(group.matrixWorld).invert(); const kinds = { false: { p: [], n: [], c: [] }, true: { p: [], n: [], c: [] } }, gone = [];
    (function look(o) {
      if (o !== group && o.userData.keep) return;
      if (o.isMesh && !o.isInstancedMesh && !o.material.map && !o.material.transparent && !Array.isArray(o.material)) {
        const out = kinds[Boolean(o.material.userData.glow)], g = o.geometry, p = g.attributes.position, q = g.attributes.normal, old = g.attributes.color, colour = o.material.color, count = g.index ? g.index.count : p.count;
        m4.multiplyMatrices(back, o.matrixWorld); m3.getNormalMatrix(m4); const flip = m4.determinant() < 0;
        for (let k = 0; k < count; k++) { const j = flip ? k - (k % 3) + 2 - (k % 3) : k, i = g.index ? g.index.getX(j) : j; v.fromBufferAttribute(p, i).applyMatrix4(m4); n.fromBufferAttribute(q, i).applyMatrix3(m3).normalize(); out.p.push(v.x, v.y, v.z); out.n.push(n.x, n.y, n.z); if (old) out.c.push(old.getX(i) * colour.r, old.getY(i) * colour.g, old.getZ(i) * colour.b); else out.c.push(colour.r, colour.g, colour.b); }
        gone.push(o);
      }
      for (const child of o.children) look(child);
    })(group);
    for (const o of gone) { o.geometry.dispose(); if (!o.children.length) o.removeFromParent(); else o.geometry = new T.BufferGeometry(); }
    for (const [lamp, { p, n: q, c }] of Object.entries(kinds)) {
      if (!p.length) continue;
      const g = new T.BufferGeometry(); for (const [name, list] of [['position', p], ['normal', q], ['color', c]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3));
      const key = `fused ${lamp}`; if (!materials.has(key)) { const m = lamp === 'true' ? new T.MeshBasicMaterial({ vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true }); m.userData.glow = lamp === 'true'; materials.set(key, m); }
      const m = new T.Mesh(g, materials.get(key)); m.castShadow = lamp === 'false'; m.receiveShadow = lamp === 'false'; group.add(m);
    }
    return group;
  }
  /** Takes something out of the world and frees what the graphics card held for it. Shared colours stay. */
  function remove(o) { o.traverse(x => { x.geometry?.dispose(); if (x.userData.own) { x.material.map?.dispose(); x.material.dispose(); } }); o.removeFromParent(); }
  root.Kit3D = { mat, glow, shade, solid, box, ball, post, limb, joint, sign, fuse, remove };
})(window);
