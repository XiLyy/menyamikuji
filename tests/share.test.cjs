// Run alongside content.test.cjs with node --test tests/*.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const base = read('index.html').match(/<meta property="og:url" content="([^"]+)"/)[1];
const { slips, buildPost, tweetLink } = vm.runInNewContext(
  read('fortunes.js') + '\n' + read('share.js') + '\n({ slips: fortunes, buildPost, tweetLink })', { URL }
);

test('X answers and results keep distinct copy and the same public slip URL', () => {
  assert.match(base, /^https:\/\//);
  for (const slip of slips) {
    const result = buildPost(slip, false, base);
    assert.equal(result.url, base + 'r/' + slip.id + '/');
    assert.ok(result.text.includes(slip.rank) && result.text.includes(slip.fan));
    assert.ok(result.text.includes(slip.item) && result.text.includes(slip.color));
    const posts = [result];
    if (slip.action.draft) {
      const answer = buildPost(slip, true, base);
      assert.equal(answer.url, result.url);
      assert.ok(answer.text.endsWith(slip.action.draft));
      assert.ok(answer.text.includes(slip.action.tag));
      assert.ok(!result.text.includes(slip.action.draft));
      posts.push(answer);
    }
    for (const post of posts) {
      const link = new URL(tweetLink(post));
      assert.equal(link.origin + link.pathname, 'https://twitter.com/intent/tweet');
      assert.equal(link.searchParams.get('text'), post.text);
      assert.deepEqual(link.searchParams.getAll('url'), [result.url]);
      assert.ok(!post.text.includes('https://'));
    }
  }
});

test('Edits and hashtags stay in the composer, out of the shared URL', () => {
  const post = buildPost(slips[0], true, base);
  post.text += '\n初夢 & お正月！ #テスト ＋ 100%';
  const link = new URL(tweetLink(post));
  assert.equal(link.searchParams.get('text'), post.text);
  assert.equal(link.searchParams.get('url'), base + 'r/1/');
  assert.equal(link.hash, '');
});

test('All static pages expose the right image and slip without running scripts', () => {
  const images = new Set();
  for (const slip of slips) {
    const dir = 'r/' + slip.id + '/';
    const page = read(dir + 'index.html');
    const url = base + dir;
    for (const attr of [
      'property="og:url" content="' + url + '"',
      'property="og:image" content="' + url + 'card.jpg"',
      'name="twitter:image" content="' + url + 'card.jpg"',
      'name="twitter:card" content="summary_large_image"',
      'rel="canonical" href="' + url + '"',
      'src="../../assets/charms/' + slip.id + '.webp"',
      'href="../../#draw"',
    ]) assert.ok(page.includes(attr), dir + ' ' + attr);
    for (const value of [slip.rank, slip.message, slip.fan, slip.item, slip.color,
      slip.action.topic, slip.action.tag, slip.action.ending]) {
      assert.ok(page.includes(value), dir + ' ' + value);
    }
    assert.doesNotMatch(page, /<script\b|<textarea\b|localStorage|intent\/tweet/);
    const image = fs.readFileSync(path.join(__dirname, '..', dir, 'card.jpg'));
    assert.equal(image.readUInt16BE(0), 0xffd8);
    assert.ok(image.length < 5 * 1024 * 1024);
    images.add(image.toString('base64'));
  }
  assert.equal(images.size, slips.length);
});
