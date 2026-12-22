// Rebuild only the two marked data blocks. The site itself has no build step.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const { PHOTOS, TIMELINES } = vm.runInNewContext(read('photos.js') + '\n' + read('timelines.js') + '\n;({ PHOTOS, TIMELINES })');
const seconds = time => time.split(':').map(Number).reduce((sum, unit) => 60 * sum + unit, 0);
const items = PHOTOS.map(p => [p.id, seconds(p.at), p.bg, p.ink, p.h > p.w ? 1 : 0]);
const groups = {};
for (const [theme, ids] of Object.entries(TIMELINES)) {
  const indices = ids.trim().split(/\s+/).map(id => items.findIndex(row => row[0] === id));
  if (indices.includes(-1)) throw Error('Unknown photo in ' + theme);
  indices.sort((a, b) => items[a][1] - items[b][1]);
  groups[theme] = [0, 1].map(kind => indices.filter(i => items[i][4] === kind));
  if (groups[theme].some(list => !list.length)) throw Error('Empty orientation in ' + theme);
}

async function build() {
  const portraits = {}, previews = {};
  const front = new Set(groups.moments[1].map(i => items[i][0]));
  for (const {id, w, h} of PHOTOS) {
    const mobile = front.has(id);
    // Keep integer dimensions close to the final photo's aspect ratio.
    const ratio = Math.max(w / h, h / w);
    const size = ratio > 1.7 ? (mobile ? 48 : 32) : ratio < 1.49 ? 40 : mobile ? 42 : 24;
    const buffer = await sharp(path.join(root, 'photos/small', id + '.webp'))
      .resize(size, size, { fit: 'inside' }).webp({ quality: mobile ? 22 : 16, effort: 6 }).toBuffer();
    const collection = mobile ? portraits : previews;
    collection[id] = buffer.toString('base64');
  }
  let html = read('index.html');
  for (const [key, value] of Object.entries({ selection: {items, groups}, portraits, previews })) {
    const start = '/* ' + key + ' */', end = '/* end ' + key + ' */';
    const i = html.indexOf(start), j = html.indexOf(end);
    if (i === -1 || j < i) throw Error('Missing HTML markers for ' + key);
    const data = JSON.stringify(value).replaceAll('<', '\\u003c');
    html = html.slice(0, i + start.length) + data + html.slice(j);
  }
  if (process.argv.includes('--check')) {
    if (html !== read('index.html')) throw Error('Stale preview data, run node tools/previews.cjs');
  } else fs.writeFileSync(path.join(root, 'index.html'), html);
  console.log(items.length + ' previews, ' + require('node:zlib').gzipSync(html).length + ' bytes of compressed HTML');
}
build().catch(error => { console.error(error); process.exitCode = 1; });
