// Wrangler serves only this allowlist. Keep the repository and private files out of dist.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ids = vm.runInNewContext(read('fortunes.js') + '\nfortunes.map(slip => slip.id)');
const files = new Set([
  'index.html', 'style.css', 'app.js', 'fortunes.js', 'links.js', 'share.js', 'card.js',
  ...['draw.mp3', 'icon.png', 'maru-heavy.woff2', 'maru.woff2', 'neko.webp', 'ogp.jpg',
    'paw.svg', 'shrine-portrait.webp', 'shrine.webp', 'smile.webp', 'title.webp',
    'yuji.woff2', 'yujisyuku-OFL.txt', 'zenmarugothic-OFL.txt'].map(name => 'assets/' + name),
]);
for (const id of ids) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid slip number');
  files.add('assets/charms/' + id + '.webp');
  files.add('r/' + id + '/index.html');
  files.add('r/' + id + '/card.jpg');
}

function checkFolder(dir, prefix = '') {
  if (fs.lstatSync(dir).isSymbolicLink()) throw new Error('Unexpected link: ' + dir);
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix + item.name;
    if (item.isDirectory()) checkFolder(path.join(dir, item.name), rel + '/');
    else if (!item.isFile() || !files.has(rel)) throw new Error('Unexpected file in dist: ' + rel);
  }
}

const base = 'https://' + JSON.parse(read('wrangler.jsonc')).routes[0].pattern + '/';
fs.mkdirSync(dist, { recursive: true });
checkFolder(dist);
for (const file of files) {
  const source = path.join(root, file);
  const output = path.join(dist, file);
  if (!fs.lstatSync(source).isFile()) throw new Error('Invalid asset: ' + file);
  if (file.endsWith('index.html')) {
    const pageURL = base + file.slice(0, -'index.html'.length);
    const html = read(file);
    if (!html.includes('property="og:url" content="' + pageURL + '"') ||
        !html.includes('rel="canonical" href="' + pageURL + '"')) {
      throw new Error('Update URL metadata before deploying: ' + file);
    }
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.copyFileSync(source, output);
}
console.log('Prepared ' + files.size + ' public files including ' + ids.length + ' results for ' + base);
