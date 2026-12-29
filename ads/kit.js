/* What the animated ads share: a small pixelated stage that is wide or tall with the screen, boxes, people from the lobby,
   a starburst, and words over the picture. */
(root => {
  /** A picture canvas used as a texture with hard pixels: draw on ink, then set map.needsUpdate. */
  function screen(T, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const map = new T.CanvasTexture(c); map.magFilter = map.minFilter = T.NearestFilter; map.generateMipmaps = false; map.colorSpace = T.SRGBColorSpace;
    return { ink: c.getContext('2d'), map };
  }
  function stage(canvas, over) {
    const T = root.THREE, still = matchMedia('(prefers-reduced-motion: reduce)').matches, textures = [];
    const renderer = new T.WebGLRenderer({ canvas, antialias: false }); renderer.setPixelRatio(1);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 16 / 9, 0.1, 60);
    // Wide on a computer or a phone on its side, tall on a phone held upright, also when it is turned in the middle (style.css).
    const upright = matchMedia('(max-aspect-ratio: 1/1)'); let tall = null;
    function fit() {
      if (tall === upright.matches) return;
      tall = upright.matches; const [w, h] = tall ? [360, 450] : [480, 270];
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    fit();
    scene.add(new T.HemisphereLight(0xffffff, 0x777788, 1.8)); const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 6, 5); scene.add(sun);
    const mat = c => new T.MeshLambertMaterial({ color: c });
    const box = (to, size, at, c) => { const m = new T.Mesh(new T.BoxGeometry(...size), mat(c)); m.position.set(...at); to.add(m); return m; };
    /** Rays in two colours, behind everything. */
    function burst(a, b, y = 1.3) {
      const g = new T.Group(); g.position.set(0, y, -5); scene.add(g);
      for (let i = 0; i < 24; i++) {
        const p = i / 24 * Math.PI * 2, q = (i + 1) / 24 * Math.PI * 2, shape = new T.BufferGeometry();
        shape.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, Math.cos(p) * 14, Math.sin(p) * 14, 0, Math.cos(q) * 14, Math.sin(q) * 14, 0], 3));
        g.add(new T.Mesh(shape, new T.MeshBasicMaterial({ color: i % 2 ? a : b, side: T.DoubleSide })));
      }
      return g;
    }
    /** Someone from the lobby, with their own face. */
    async function person(who, options = {}) {
      const p = root.Models.make('person', { ...options, face: root.FaceTexture.faceOf(who.face, who.username) });
      await root.FaceTexture.make(who.face, who.username).then(t => { textures.push(t); p.front.map = t; p.front.needsUpdate = true; }).catch(() => {});
      return p;
    }
    const title = document.createElement('p'), small = document.createElement('p'); title.className = 'spot-title'; small.className = 'spot-small'; over.append(title, small);
    return {
      T, scene, still, fit, mat, box, burst, person, get tall() { return tall; },
      screen(w, h) { const s = screen(T, w, h); textures.push(s.map); return s; },
      words(a, b = '') { if (title.textContent !== a) title.textContent = a; if (small.textContent !== b) small.textContent = b; },
      look(x, y, z, tx, ty, tz) { camera.position.set(x, y, z); camera.lookAt(tx, ty, tz); },
      render() { renderer.render(scene, camera); },
      close() { scene.traverse(o => { o.geometry?.dispose(); }); for (const t of textures) t.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
    };
  }
  root.LobbyAdKit = { stage };
})(typeof window !== 'undefined' ? window : globalThis);
