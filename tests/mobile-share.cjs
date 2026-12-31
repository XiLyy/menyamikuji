// Optional Playwright regression test. All network requests are intercepted.
// Only the phone's system sharing interface is simulated. Never open X.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit, devices } = require('playwright');

const root = path.resolve(__dirname, '..');
const origin = 'https://local.invalid/';
const publicSite = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .match(/<meta property="og:url" content="([^"]+)"/)[1];

async function check(engine) {
  const browser = await engine.launch({
    executablePath: engine === chromium ? process.env.CHROMIUM_PATH : webkit.executablePath(),
  });
  try {
    const page = await browser.newPage({
      ...devices[engine === chromium ? 'Pixel 5' : 'iPhone 13'],
      reducedMotion: 'reduce',
      locale: 'ja-JP',
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.context().route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith('blob:' + origin)) return route.continue();
      if (!url.startsWith(origin)) {
        errors.push('Unexpected request to ' + url);
        return route.abort();
      }
      const file = url.slice(origin.length) || 'index.html';
      return route.fulfill({ path: path.join(root, file) });
    });
    await page.addInitScript(() => {
      window.sent = [];
      window.mode = 'files';
      Object.defineProperty(navigator, 'canShare', { value(data) {
        if (window.mode === 'text') return !!data.text;
        if (data.text && data.files?.[0]?.size) window.ready = true;
        return true;
      } });
      Object.defineProperty(navigator, 'share', { value(data) {
        window.sent.push(data);
        if (window.mode === 'cancel') throw new DOMException('Cancel', 'AbortError');
        if (window.mode === 'deny') throw new DOMException('Deny', 'NotAllowedError');
        return Promise.resolve();
      } });
      // Force an early tap before the real canvas has finished encoding.
      const encode = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (...args) {
        if (window.mode === 'slow') window.resume = () => encode.apply(this, args);
        else encode.apply(this, args);
      };
    });
    await page.goto(origin);
    const choose = async (id, mode = 'files') => {
      await page.evaluate(({ id, mode }) => {
        window.mode = mode;
        window.ready = false;
        window.sent = [];
        localStorage.setItem('menyamikuji.book.v1', JSON.stringify([id]));
        document.getElementById('openBook').click();
        document.querySelector('.entry').click();
      }, { id, mode });
      if (!['slow', 'text'].includes(mode)) await page.waitForFunction(() => window.ready);
    };
    const tap = id => page.locator('#' + id).tap();
    const last = () => page.evaluate(() => {
      const data = window.sent.at(-1);
      return {
        calls: window.sent.length,
        text: data.text,
        file: data.files?.[0]?.name,
        type: data.files?.[0]?.type,
        size: data.files?.[0]?.size,
        modal: document.querySelector('dialog[open]')?.id,
      };
    });
    function checkTags(text) {
      assert.deepEqual(text.match(/#[\p{L}\p{N}_]+/gu), ['#めにゃみくじ2027', '#ねえねえめいにゃ']);
    }
    await tap('pageShare');
    checkTags((await last()).text);
    const url = publicSite + 'r/20/';
    await choose(20);
    await tap('answer');
    const answer = await last();
    assert.equal(answer.calls, 1);
    assert.equal(answer.modal, undefined);
    assert.equal(answer.type, 'image/png');
    assert.ok(answer.size > 0);
    checkTags(answer.text);
    assert.ok(answer.text.includes(url + '\n\n'));
    await tap('share');
    const result = await last();
    assert.equal(result.calls, 2);
    assert.equal(result.modal, undefined);
    assert.equal(result.file, answer.file);
    assert.ok(result.text.includes('めにゃっこ運'));
    checkTags(result.text);
    assert.ok(result.text.endsWith(url));
    await tap('quickShare');
    checkTags((await last()).text);
    await tap('editAnswer');
    await page.locator('#postText').fill('新年におすすめの一冊');
    await tap('nativeShare');
    assert.equal((await last()).text, '新年におすすめの一冊\n' + url);
    await page.locator('#post .close').tap();

    await page.evaluate(() => { window.mode = 'cancel'; });
    await tap('share');
    assert.equal((await last()).modal, undefined);
    await page.evaluate(() => { window.mode = 'deny'; });
    await tap('answer');
    await page.locator('#post[open]').waitFor();
    assert.equal((await last()).modal, 'post');
    await page.locator('#post .close').tap();

    await choose(3, 'slow');
    await tap('answer');
    await page.locator('#post[open]').waitFor();
    assert.equal(await page.evaluate(() => window.sent.length), 0);
    await page.waitForFunction(() => !!window.resume);
    await page.evaluate(() => window.resume());
    await tap('nativeShare');
    checkTags((await last()).text);
    assert.ok((await last()).text.includes(publicSite + 'r/3/\n\n'));
    await page.locator('#post .close').tap();

    await choose(21, 'text');
    assert.ok(await page.locator('#answer').isHidden());
    await tap('share');
    await page.locator('#postImage').waitFor();
    assert.equal(await page.evaluate(() => window.sent.length), 0);
    assert.equal(await page.locator('#nativeLabel').textContent(), '文とリンクを共有');
    await page.goto(origin + 'r/20/index.html');
    await tap('pageShare');
    checkTags((await last()).text);
    assert.equal(page.context().pages().length, 1);
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'Mobile sharing passed');
  } finally {
    await browser.close();
  }
}

check(chromium).then(() => check(webkit)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
