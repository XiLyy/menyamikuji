// Run with Node 18 or later. The site itself has no runtime dependencies.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'fortunes.js'), 'utf8');
const slips = vm.runInNewContext(source + '\nfortunes');
const fields = ['id', 'message', 'fan'];

test('Numbers and messages are unique', () => {
  assert.equal(slips.length, 36);
  for (const field of fields) {
    assert.equal(new Set(slips.map(slip => slip[field])).size, slips.length, field);
  }
  for (const id of [222, 515, 1125]) assert.ok(slips.some(slip => slip.id === id));
});

test('All drawings fit the HTML and exported card', () => {
  for (const slip of slips) {
    assert.ok(Number.isInteger(slip.id) && slip.id > 0);
    assert.match(slip.swatch, /^#[a-f0-9]{6}$/i);
    const lines = slip.message.split('\n');
    assert.equal(lines.length, 3);
    for (const line of lines) {
      assert.ok(line.length && line.length <= 18, line);
      assert.doesNotMatch(line, /^[、。」？！…ーゃゅょっ]|「$/u);
    }
    for (const [field, limit] of Object.entries({rank: 4, fan: 14, item: 9, color: 7})) {
      assert.ok(slip[field].length && slip[field].length <= limit, slip[field]);
    }
    const asset = fs.readFileSync(path.join(root, 'assets', 'charms', slip.id + '.webp'));
    assert.equal(asset.toString('ascii', 8, 12), 'WEBP');
  }
});

test('The fan fortune has the same heading on the slip, saved image and share text', () => {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  assert.match(read('index.html'), /<dt>めにゃっこ運<\/dt>/);
  assert.match(read('card.js'), /text\('めにゃっこ運',/);
  assert.match(read('app.js'), /'めにゃっこ運　' \+ slip\.fan/);
});

test('Public assets have relative paths so project pages also work', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /濵川明那/);
  for (const match of html.matchAll(/\b(?:src|href|srcset)="([^"#]+)"/g)) {
    if (match[1].startsWith('https://')) continue;
    assert.ok(!path.isAbsolute(match[1]));
    assert.ok(fs.existsSync(path.join(root, match[1])), match[1]);
  }
});
