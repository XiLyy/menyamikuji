'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const byId = new Map(fortunes.map((slip) => [slip.id, slip]));
  const keys = { book: 'menyamikuji.book.v1', sound: 'menyamikuji.sound' };
  let canStore = true;
  let current = null;
  let drawing = false;
  let noticeTimer;
  let saving = false;
  let savedURL;

  function read(key) {
    try { return localStorage.getItem(key); }
    catch { canStore = false; return null; }
  }

  function remember(key, value) {
    try { localStorage.setItem(key, value); }
    catch { canStore = false; }
  }

  function readBook() {
    try {
      const ids = JSON.parse(read(keys.book));
      if (Array.isArray(ids)) return [...new Set(ids.filter((id) => byId.has(id)))];
    } catch { /* Ignore a damaged entry. */ }
    return [];
  }

  let collected = readBook();
  let sound = read(keys.sound) === 'on';

  const imagePath = (id) => 'assets/charms/' + id + '.webp';

  function toast(text) {
    const el = $('toast');
    clearTimeout(noticeTimer);
    el.textContent = text;
    el.classList.add('show');
    noticeTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function updateSound() {
    const control = $('audioToggle');
    control.setAttribute('aria-pressed', String(sound));
    control.title = sound ? '効果音をオフにする' : '効果音をオンにする';
    control.querySelector('use').setAttribute('href', sound ? '#i-sound' : '#i-mute');
    if (!sound) $('rattle').pause();
  }

  function playSound() {
    if (!sound) return;
    const player = $('rattle');
    player.currentTime = 0;
    player.play().catch((error) => {
      if (error.name !== 'AbortError') toast('この端末では効果音を再生できませんでした。');
    });
  }

  function tweetLink(lines, includeSite = false) {
    const url = new URL('https://twitter.com/intent/tweet');
    url.searchParams.set('text', lines.join('\n'));
    // Never put a local path or a private preview URL in the post.
    if (includeSite && location.hostname.endsWith('.github.io')) {
      url.searchParams.set('url', new URL('.', location.href).href);
    }
    return url.href;
  }

  function shareLink(slip) {
    return tweetLink([
      '今日のめにゃみくじは【' + slip.rank + '】🐶💛',
      'めにゃっこ運　' + slip.fan,
      'ラッキーアイテム　' + slip.item,
      'ラッキーカラー　' + slip.color,
      '',
      '#めにゃみくじ #濵川明那',
    ], true);
  }

  function showAction({ action, rank }) {
    $('topic').textContent = action.topic;
    $('actionTag').textContent = action.tag;
    $('ending').textContent = action.ending;
    const link = $('answer');
    link.hidden = !action.draft;
    if (action.draft) {
      // Leave the cursor after the prompt so the writer can continue in X.
      link.href = tweetLink([
        '#めにゃみくじ【' + rank + '】🐶💛',
        action.tag,
        '',
        action.draft,
      ]);
    } else {
      link.removeAttribute('href');
    }
  }

  function showResult(slip) {
    current = slip;
    $('lotNumber').textContent = '第' + slip.id + '番';
    $('rank').textContent = slip.rank;
    $('rank').classList.toggle('long', slip.rank.length > 2);
    $('charm').src = imagePath(slip.id);
    for (const part of ['message', 'fan', 'item', 'color']) $(part).textContent = slip[part];
    $('swatch').style.backgroundColor = slip.swatch;
    showAction(slip);
    $('share').href = shareLink(slip);
    $('welcome').hidden = true;
    $('result').hidden = false;
    $('home').hidden = false;
    $('result').classList.add('revealing');
    $('fortuneTitle').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function showHome(focus = true) {
    $('result').hidden = true;
    $('result').classList.remove('revealing');
    $('home').hidden = true;
    $('welcome').hidden = false;
    if (focus) $('draw').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function draw() {
    if (drawing || saving) return;
    drawing = true;
    const last = current?.id ?? collected[0];
    const choices = fortunes.filter((slip) => slip.id !== last);
    const slip = choices[Math.floor(Math.random() * choices.length)];
    // Load the little illustration while the box rattles.
    $('charm').src = imagePath(slip.id);
    playSound();
    if (!reduceMotion.matches) {
      showHome(false);
      $('drawLabel').textContent = 'めにゃっこ集合！';
      $('draw').setAttribute('aria-disabled', 'true');
      $('welcome').classList.add('drawing');
      $('openBook').disabled = $('about').disabled = true;
    }
    window.setTimeout(() => {
      if (canStore) collected = readBook();
      collected = [slip.id, ...collected.filter((id) => id !== slip.id)];
      remember(keys.book, JSON.stringify(collected));
      $('welcome').classList.remove('drawing');
      $('draw').removeAttribute('aria-disabled');
      $('drawLabel').textContent = 'おみくじを引く';
      $('openBook').disabled = $('about').disabled = false;
      showResult(slip);
      drawing = false;
    }, reduceMotion.matches ? 0 : 780);
  }

  function fillBook() {
    const entries = $('collection');
    entries.replaceChildren();
    $('empty').hidden = collected.length > 0;
    $('clear').hidden = collected.length === 0;
    $('counter').textContent = collected.length === fortunes.length
      ? 'おめでとう！ 全' + fortunes.length + '種そろいました'
      : '集めたおみくじ　' + collected.length + ' / ' + fortunes.length + ' 種';
    $('storageNotice').textContent = canStore
      ? '引いた札はこのブラウザに保存されます。'
      : 'このブラウザではページを閉じると記録が消えます。';
    for (const id of collected) {
      const slip = byId.get(id);
      const entry = document.createElement('button');
      entry.type = 'button';
      entry.className = 'entry';
      const image = document.createElement('img');
      image.alt = '';
      image.loading = 'lazy';
      image.src = imagePath(id);
      const label = document.createElement('small');
      label.textContent = '第' + id + '番';
      const fortune = document.createElement('span');
      fortune.textContent = slip.rank;
      entry.append(image, label, fortune);
      entry.addEventListener('click', () => {
        $('book').close();
        showResult(slip);
      });
      entries.append(entry);
    }
  }

  async function save() {
    if (!current || saving || drawing) return;
    saving = true;
    $('save').setAttribute('aria-busy', 'true');
    const slip = current;
    try {
      const blob = await makeFortuneCard(slip, $('name').querySelector('img').src, imagePath(slip.id));
      if (savedURL) URL.revokeObjectURL(savedURL);
      savedURL = URL.createObjectURL(blob);
      const link = $('downloadLink');
      link.download = 'めにゃみくじ_第' + slip.id + '番_' + slip.rank + '.png';
      link.href = savedURL;
      if (matchMedia('(pointer: coarse)').matches) {
        // A long press also works in mobile browsers that ignore download.
        $('savedCard').src = savedURL;
        $('picture').showModal();
      } else {
        link.click();
      }
    } catch {
      toast('画像を作れませんでした。もう一度お試しください。');
    } finally {
      $('save').removeAttribute('aria-busy');
      saving = false;
    }
  }

  $('draw').addEventListener('click', draw);
  $('again').addEventListener('click', draw);
  $('home').addEventListener('click', () => showHome());
  $('save').addEventListener('click', save);
  $('total').textContent = fortunes.length;
  $('about').addEventListener('click', () => $('info').showModal());
  $('audioToggle').addEventListener('click', () => {
    sound = !sound;
    remember(keys.sound, sound ? 'on' : 'off');
    updateSound();
    toast(sound ? '効果音をオンにしました' : '効果音をオフにしました');
  });
  updateSound();
  $('openBook').addEventListener('click', () => {
    if (canStore) collected = readBook();
    fillBook();
    $('book').showModal();
    $('book').scrollTop = 0;
  });
  $('firstDraw').addEventListener('click', () => {
    $('book').close();
    draw();
  });
  $('clear').addEventListener('click', () => $('confirmClear').showModal());
  $('clearAll').addEventListener('click', () => {
    collected = [];
    remember(keys.book, '[]');
    $('confirmClear').close();
    fillBook();
    $('book').scrollTop = 0;
    $('firstDraw').focus({ preventScroll: true });
  });
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close, .cancel').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }
  window.addEventListener('storage', (event) => {
    if (event.key === keys.book || event.key === null) {
      collected = readBook();
      if ($('book').open) fillBook();
    }
    if (event.key === keys.sound || event.key === null) {
      sound = read(keys.sound) === 'on';
      updateSound();
    }
  });

  // Keep drifting petals off the message and use a fixed pattern across draws.
  [4, 11, 18, 25, 30, 36, 67, 71, 80, 85, 91, 96].forEach((left, n) => {
    const petal = document.createElement('i');
    petal.style.left = left + '%';
    petal.style.setProperty('--size', 9 + (n * 5 % 9) + 'px');
    petal.style.setProperty('--period', 12 + (n * 7 % 9) + 's');
    petal.style.setProperty('--start', -(n * 3.6 % 14) + 's');
    $('petals').append(petal);
  });
})();
