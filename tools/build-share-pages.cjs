// Build the read-only result pages and their 2:1 X cards without a server.
// Playwright is a development dependency only. See README.md.
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://preview.invalid/';

async function build() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 600 }, locale: 'ja-JP', reducedMotion: 'reduce',
    });
    const template = (await fs.readFile(path.join(root, 'index.html'), 'utf8'))
      .replace(/ *<script defer src="(?:app|share)\.js"><\/script>\n/g, '');
    // Never contact the published site, X or a user's browser profile.
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url === origin) return route.fulfill({ contentType: 'text/html', body: template });
      const file = url.slice(origin.length);
      if (!url.startsWith(origin) || !/^(?:assets\/[\w/-]+\.\w+|style\.css|fortunes\.js|card\.js)$/.test(file)) {
        return route.abort();
      }
      return route.fulfill({ path: path.join(root, file) });
    });
    await page.goto(origin);
    const { base, slips } = await page.evaluate(() => {
      const base = document.querySelector('meta[property="og:url"]').content;
      document.querySelectorAll('script, nav, #welcome, .actions, dialog, #toast, #rattle, #answer, #petals, symbol:not(#i-flower):not(#i-paw)').forEach(el => el.remove());
      document.body.className = 'shared-page';
      document.getElementById('result').hidden = false;
      document.getElementById('again').outerHTML =
        '<a class="cta again" href="../../#draw"><svg class="icon paw" aria-hidden="true"><use href="#i-paw"/></svg>自分も引く</a>';
      document.querySelector('footer').textContent = '濵川明那さんを応援する非公式ファンおみくじ';
      return { base, slips: fortunes };
    });
    await page.addStyleTag({ path: path.join(__dirname, 'share-preview.css') });

    for (const slip of slips) {
      const dir = path.join(root, 'r', String(slip.id));
      const url = new URL('r/' + slip.id + '/', base).href;
      const html = await page.evaluate(async ({ slip, url }) => {
        renderSlip(slip, 'assets/charms/' + slip.id + '.webp');
        await Promise.all([...document.images].map(img => img.decode()));
        await document.fonts.ready;
        // A static page provides the same result for readers and link crawlers.
        const doc = document.documentElement.cloneNode(true);
        doc.querySelectorAll('style').forEach(el => el.remove());
        const title = '第' + slip.id + '番「' + slip.rank + '」｜めにゃみくじ';
        const desc = 'めにゃっこ運　' + slip.fan + '。ラッキーアイテムは' + slip.item + '。あなたも一枚引いてみてね。';
        const alt = title + '。' + slip.message.replaceAll('\n', '') + ' ラッキーアイテムは' + slip.item + '、ラッキーカラーは' + slip.color + '。';
        const image = url + 'card.jpg';
        doc.querySelector('title').textContent = title;
        const head = doc.querySelector('head');
        const canonical = document.createElement('link');
        canonical.rel = 'canonical';
        canonical.href = url;
        head.append(canonical);
        for (const [key, val] of Object.entries({
          'description': desc, 'og:title': title, 'og:description': desc, 'og:url': url,
          'og:image': image, 'og:image:type': 'image/jpeg', 'og:image:alt': alt,
          'og:image:width': '1200', 'og:image:height': '600',
          'twitter:title': title, 'twitter:description': desc,
          'twitter:image': image, 'twitter:image:alt': alt,
        })) {
          const attr = key.startsWith('og:') ? 'property' : 'name';
          const meta = head.querySelector('meta[' + attr + '="' + key + '"]') || document.createElement('meta');
          meta.setAttribute(attr, key);
          meta.content = val;
          if (!meta.parentNode) head.append(meta);
        }
        for (const attr of ['src', 'srcset', 'href']) {
          for (const el of doc.querySelectorAll('[' + attr + ']')) {
            const value = el.getAttribute(attr);
            if (value.startsWith('assets/') || value === 'style.css') {
              el.setAttribute(attr, '../../' + value);
            }
          }
        }
        return '<!doctype html>\n' + doc.outerHTML.replace(/\n[ \t]*\n/g, '\n').replace(/[ \t]+\n/g, '\n') + '\n';
      }, { slip, url });
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, 'index.html'), html);
      await page.screenshot({ path: path.join(dir, 'card.jpg'), quality: 92, type: 'jpeg' });
    }
    console.log('Generated ' + slips.length + ' share pages and images.');
  } finally {
    await browser.close();
  }
}

build().catch(error => { console.error(error); process.exitCode = 1; });
