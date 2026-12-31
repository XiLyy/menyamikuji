// Run alongside content.test.cjs with node --test tests/*.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const base = read('index.html').match(/<meta property="og:url" content="([^"]+)"/)[1];
const { slips, buildPost, tweetLink } = vm.runInNewContext(
  read('fortunes.js') + '\n' + read('links.js') + '\n' + read('share.js') + '\n({ slips: fortunes, buildPost, tweetLink })', { URL }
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
      assert.deepEqual(post.text.match(/#[\p{L}\p{N}_]+/gu), ['#めにゃみくじ2027', '#ねえねえめいにゃ']);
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
    assert.equal(page.match(/<script\b/g)?.length, 1);
    assert.ok(page.includes('src="../../links.js"'));
    assert.doesNotMatch(page, /<textarea\b|localStorage|intent\/tweet|src="[^"]*app\.js"/);
    const image = fs.readFileSync(path.join(__dirname, '..', dir, 'card.jpg'));
    assert.equal(image.readUInt16BE(0), 0xffd8);
    assert.ok(image.length < 5 * 1024 * 1024);
    images.add(image.toString('base64'));
  }
  assert.equal(images.size, slips.length);
});

test('Home and every result use the Workers domain and exactly one canonical card', () => {
  const config = JSON.parse(read('wrangler.jsonc'));
  const [route] = config.routes;
  assert.equal(config.routes.length, 1);
  assert.equal(route.custom_domain, true);
  assert.equal(config.workers_dev, false);
  assert.equal(config.assets.directory, './dist');
  assert.equal(base, 'https://' + route.pattern + '/');
  const home = read('index.html');
  for (const slip of [null, ...slips]) {
    const prefix = slip ? 'r/' + slip.id + '/' : '';
    const page = slip ? read(prefix + 'index.html') : home;
    const image = prefix + (slip ? 'card.jpg' : 'assets/ogp.jpg');
    const metadata = {
      'rel="canonical" href': base + prefix,
      'property="og:url" content': base + prefix,
      'property="og:image" content': base + image,
      'property="og:image:type" content': 'image/jpeg',
      'property="og:image:width" content': '1200',
      'property="og:image:height" content': slip ? '600' : '630',
      'name="twitter:card" content': 'summary_large_image',
      'name="twitter:image" content': base + image,
    };
    for (const [attr, value] of Object.entries(metadata)) {
      assert.equal(page.split(attr + '=').length, 2, prefix + attr);
      assert.ok(page.includes(attr + '="' + value + '"'), prefix + attr);
    }
    assert.doesNotMatch(page, /github\.io/);
    const alt = page.match(/property="og:image:alt" content="([^"]+)"/)[1];
    assert.ok(page.includes('name="twitter:image:alt" content="' + alt + '"'));
    assert.ok(alt.includes('めにゃみくじ'));
    const bytes = fs.readFileSync(path.join(__dirname, '..', image));
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.ok(bytes.length < 5 * 1024 * 1024);
  }
});

test('LINE and the system sheet keep the caption and a single public link together', () => {
  const { lineLink, textWithLink } = vm.runInNewContext(
    read('links.js') + '\n({ lineLink, textWithLink })', { URL }
  );
  const posts = [{ text: '初夢 & お正月！\n#めにゃみくじ2027 #ねえねえめいにゃ + 100%', url: base }];
  for (const slip of slips) {
    posts.push(buildPost(slip, false, base));
    if (slip.action.draft) posts.push(buildPost(slip, true, base));
  }
  for (const post of posts) {
    const line = new URL(lineLink(post));
    assert.equal(line.origin + line.pathname, 'https://line.me/R/share');
    assert.deepEqual(line.searchParams.getAll('text'), [post.text + '\n' + post.url]);
    assert.equal(line.hash, '');
    assert.equal(textWithLink(post), line.searchParams.get('text'));
  }
  assert.equal(textWithLink({ text: '  ', url: base }), base);
});

test('Mobile share detects ignored files, honours cancellation and handles denied access', async () => {
  const navigator = {};
  const { supportsShare, sendToDevice } = vm.runInNewContext(
    read('links.js') + '\n({ supportsShare, sendToDevice })', { navigator, URL }
  );
  const link = { text: 'めにゃみくじ', url: base };
  const photo = { files: [{ type: 'image/png' }], text: link.text + '\n' + base };
  const calls = [];
  assert.equal(await sendToDevice(link), false);
  navigator.share = data => calls.push(data);
  assert.equal(supportsShare(photo), false);
  const result = sendToDevice(link);
  assert.deepEqual(calls, [link], 'the device sheet must open during the tap');
  assert.equal(await result, true);
  navigator.canShare = data => Boolean(data.text || data.url);
  assert.equal(await sendToDevice(photo), false);
  assert.deepEqual(calls, [link]);
  navigator.canShare = () => true;
  assert.equal(await sendToDevice(photo), true);
  assert.deepEqual(calls, [link, photo]);
  navigator.share = async () => { throw new DOMException('Cancelled', 'AbortError'); };
  assert.equal(await sendToDevice(photo), true, 'do not open another dialog after cancel');
  navigator.share = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
  assert.equal(await sendToDevice(link), false);
  navigator.canShare = () => { throw new Error('API unavailable'); };
  assert.equal(supportsShare(photo), false);
});

test('Direct X shares attach one PNG and leave the answer prompt after its public link', () => {
  const { imageShareData } = vm.runInNewContext(
    read('links.js') + '\n' + read('share.js') + '\n({ imageShareData })', { URL }
  );
  for (const slip of slips) {
    const file = { name: slip.id + '.png', type: 'image/png' };
    for (const answering of slip.action.draft ? [true, false] : [false]) {
      const post = buildPost(slip, answering, base);
      const data = imageShareData(post, file, answering ? slip.action.draft : '');
      assert.equal(data.files.length, 1);
      assert.equal(data.files[0], file);
      assert.equal(data.text.split(post.url).length, 2);
      assert.equal(data.url, undefined);
      if (answering) {
        assert.ok(data.text.includes(slip.action.tag));
        assert.ok(data.text.endsWith(post.url + '\n\n' + slip.action.draft));
      } else {
        assert.equal(data.text, post.text + '\n' + post.url);
      }
      const edited = { ...post, text: post.text + '私の答えです' };
      assert.equal(imageShareData(edited, file).text, edited.text + '\n' + post.url);
    }
  }
});
