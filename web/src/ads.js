/** The ads shown before an app opens (ads/README.md): the animated ones by name, then every video in ads/videos. */
const SCENES = ['doomdipper', 'goldbarren', 'prompting', 'judo', 'kanpai'], MOST = 25 * 1024 * 1024; // Cloudflare serves no file larger than this with a site
/** What the animated ads need: Watashiwa's people, with the faces from Faces. */
export const SCRIPTS = ['/faces/face.js', '/vendor/three.js', '/watashiwa/faces.js', '/watashiwa/models.js', '/friends/kit.js', ...SCENES.map(s => `/friends/${s}.js`)];
/** The list of ads, from the files ({ name, size }) in ads/videos. */
export function ads(files) {
  const videos = files.filter(f => /\.(mp4|webm)$/i.test(f.name) && !f.name.startsWith('.')).sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const { name, size } of videos) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) throw new Error(`ads/videos/${name}: use only letters, digits, dots and dashes in the name`);
    if (size > MOST) throw new Error(`ads/videos/${name}: larger than 25 MB, which the site cannot serve; make it smaller first (ads/README.md)`);
  }
  return [...SCENES, ...videos.map(f => `videos/${f.name}`)];
}
