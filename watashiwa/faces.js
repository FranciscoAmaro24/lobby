/* A lobby member's face as a small pixelated picture, for the front of a cube head. Without a saved face, one is made
   from the username, so the same person always looks the same. */
(root => {
  const SIZE = 18;
  // A small, steady random number source from a name.
  function seeded(text) {
    let h = 2166136261;
    for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const LEAVE = ['eyes', 'mouth', 'glasses'];
  const faceOf = (face, username) => face ? root.Face.sanitize(face) : root.Face.random(seeded(username || 'someone'));
  /** A texture of the face, SIZE pixels square, drawn with hard pixels. */
  function make(face, username) {
    const f = faceOf(face, username), F = root.Face;
    // Without the picture's background square: around the face is the head's own skin. The eyes, mouth and glasses are
    // blocks on the head (models.js), so the picture leaves them out.
    const [tag, attrs, , ...parts] = F.draw(f, { leave: LEAVE });
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(F.toSVG([tag, attrs, ...parts]))}`;
    return new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = c.height = SIZE;
        const x = c.getContext('2d'); x.fillStyle = F.SKIN[f.face.skin] || F.SKIN[1]; x.fillRect(0, 0, SIZE, SIZE);
        // The head, without the shoulders.
        x.drawImage(img, 28, 22, 144, 144, 0, 0, SIZE, SIZE);
        const t = new THREE.CanvasTexture(c);
        t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false;
        ok(t);
      };
      img.onerror = () => no(new Error('the face could not be drawn'));
      img.src = url;
    });
  }
  root.FaceTexture = { SIZE, LEAVE, make, faceOf };
})(window);
