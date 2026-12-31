'use strict';

// Use the published page even in the standalone HTML or a local preview.
function buildPost(slip, answering, base) {
  const lines = answering ? [
    '#めにゃみくじ【' + slip.rank + '】🐶💛',
    slip.action.tag,
    '',
    slip.action.draft,
  ] : [
    '今日のめにゃみくじは【' + slip.rank + '】🐶💛',
    'めにゃっこ運　' + slip.fan,
    'ラッキーアイテム　' + slip.item,
    'ラッキーカラー　' + slip.color,
    '',
    '#めにゃみくじ #濵川明那',
  ];
  return { text: lines.join('\n'), url: new URL('r/' + slip.id + '/', base).href };
}

// Send a single caption. Some phone apps ignore a separate URL when a file
// is attached. For "answer", leave the unfinished sentence at the cursor.
function imageShareData(post, file, draft = '') {
  const text = draft && post.text.endsWith(draft)
    ? [post.text.slice(0, -draft.length).trimEnd(), post.url, '', draft].join('\n')
    : textWithLink(post);
  return { files: [file], text };
}

function setupSharing(prepareCard) {
  const $ = id => document.getElementById(id);
  const base = document.querySelector('meta[property="og:url"]').content;
  const dialog = $('post');
  const openLinks = setupPageSharing();
  let quick;
  let current;
  let active;
  let sharing = false;
  // The primary pointer can change when a touch device also has a mouse.
  const touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;

  function status(message) {
    $('postStatus').textContent = message;
  }

  function attachment(post) {
    if (!post.file) return null;
    const data = imageShareData(post, post.file, post.draft);
    return supportsShare(data) ? data : null;
  }

  function imageFile(card) {
    if (!window.File || !navigator.canShare || !navigator.share) return null;
    try { return new File([card.blob], card.filename, { type: 'image/png' }); }
    catch { return null; }
  }

  function canSharePNG() {
    if (!window.File || !navigator.canShare || !navigator.share) return false;
    try {
      const png = new File([], 'menyamikuji.png', { type: 'image/png' });
      return supportsShare({ files: [png] });
    } catch { return false; }
  }

  function setNativeButton(post) {
    const image = !!attachment(post);
    $('nativeLabel').textContent = image ? '画像とリンクを共有' : '文とリンクを共有';
    $('nativeShare').hidden = !image && !supportsShare({ text: post.text, url: post.url });
    return image;
  }

  // Never wait for a PNG or clipboard permission before navigator.share().
  // iOS requires it to run synchronously in the original tap.
  async function shareResult(data, fallback) {
    if (sharing) return;
    const post = quick;
    sharing = true;
    const handled = await sendToDevice(data);
    sharing = false;
    if (!handled && post === quick && !$('result').hidden && !document.querySelector('dialog[open]')) {
      fallback();
    }
  }

  $('quickShare').addEventListener('click', () => {
    const post = quick;
    if (post.preparing) return openPost(false, { general: true });
    const data = attachment(post) || { text: post.text, url: post.url };
    shareResult(data, () => openLinks(post));
  });

  function fitDraft() {
    const field = $('postText');
    field.style.height = 'auto';
    field.style.height = (field.scrollHeight + 2) + 'px';
  }

  function manualHelp() {
    if (!$('copyImage').hidden) return '「画像をコピー」を押して、Xの投稿欄に貼り付けてください。';
    return touch ? '画像を長押ししてコピーし、Xの投稿欄に貼り付けるか、画像を保存して添付してください。'
      : '画像を保存して、Xの投稿画面で添付してください。';
  }

  async function openPost(answering, { general = false, failed = false } = {}) {
    const slip = current;
    const post = buildPost(slip, answering, base);
    if (answering) post.draft = slip.action.draft;
    active = post;
    $('postTitle').textContent = general ? '結果を共有' : answering ? 'Xで答える' : 'Xで結果をシェア';
    $('postRank').textContent = '第' + slip.id + '番　' + slip.rank;
    $('postText').value = post.text;
    $('postURL').href = post.url;
    $('postURL').textContent = post.url.replace('https://', '');
    $('openX').href = tweetLink(post);
    $('imageStatus').textContent = '画像を作成中…';
    $('imageStatus').hidden = false;
    $('postImage').hidden = true;
    $('postImage').removeAttribute('src');
    $('savePostImage').hidden = $('copyImage').hidden = $('nativeShare').hidden = true;
    $('savePostImage').removeAttribute('href');
    $('copyPost').hidden = $('copyURL').hidden = !navigator.clipboard?.writeText;
    status('投稿文にこの札のリンクが付きます。');
    dialog.showModal();
    fitDraft();
    dialog.scrollTop = 0;
    try {
      const card = await prepareCard(slip);
      // A slow render must not replace a newer draw or a reopened dialog.
      if (!card || active !== post) return;
      post.blob = card.blob;
      $('postImage').src = card.preview;
      $('postImage').hidden = false;
      $('imageStatus').hidden = true;
      $('savePostImage').href = card.url;
      $('savePostImage').download = card.filename;
      $('savePostImage').hidden = false;
      $('copyImage').hidden = !(window.ClipboardItem && navigator.clipboard?.write);
      post.file = quick.file || imageFile(card);
      const hasImage = setNativeButton(post);
      if (failed) {
        status('共有メニューを開けませんでした。' + manualHelp());
      } else if (hasImage) {
        status(general ? '共有先を選んだら、送る前に画像と文面をご確認ください。'
          : '共有先でXを選んでください。投稿前に画像と文面をご確認ください。');
      } else {
        status(manualHelp());
      }
    } catch {
      if (active !== post) return;
      $('imageStatus').textContent = '画像を作れませんでした';
      setNativeButton(post);
      status('文とリンクだけでもXの投稿画面を開けます。');
    }
  }

  $('postText').addEventListener('input', () => {
    fitDraft();
    active.text = $('postText').value;
    active.draft = '';
    if (active.blob) setNativeButton(active);
    $('openX').href = tweetLink(active);
  });

  async function copy(what) {
    const post = active;
    try {
      if (what === 'image') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': post.blob })]);
        if (active === post) status('画像をコピーしました。Xの投稿欄に貼り付けてください。');
      } else {
        await navigator.clipboard.writeText(what === 'url' ? post.url : textWithLink(post));
        if (active === post) status(what === 'url' ? 'リンクをコピーしました。' : '投稿文とリンクをコピーしました。');
      }
    } catch {
      if (active !== post) return;
      status(what === 'image' ? 'コピーできませんでした。「画像を保存」から保存してXで添付してください。'
        : 'コピーできませんでした。文やリンクを選択してコピーしてください。');
    }
  }
  $('copyImage').addEventListener('click', () => copy('image'));
  $('copyPost').addEventListener('click', () => copy('text'));
  $('copyURL').addEventListener('click', () => copy('url'));

  $('nativeShare').addEventListener('click', async () => {
    const post = active;
    const data = attachment(post) || { text: post.text, url: post.url };
    if (!(await sendToDevice(data)) && active === post) {
      status('端末で共有できませんでした。' + (post.blob ? manualHelp() : '文とリンクでXを開けます。'));
    }
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    active = null;
    $('postText').value = '';
    $('openX').removeAttribute('href');
  });

  $('editAnswer').addEventListener('click', () => openPost(true));
  $('editResult').addEventListener('click', () => openPost(false));

  for (const button of [$('share'), $('answer')]) {
    button.addEventListener('click', event => {
      // Modified clicks still open the ordinary Web Intent with its card link.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const answering = button.id === 'answer';
      if (touch && quick.file) {
        const post = answering
          ? { ...buildPost(current, true, base), file: quick.file, draft: current.action.draft }
          : quick;
        const data = attachment(post);
        if (data) return shareResult(data, () => openPost(answering, { failed: true }));
      }
      // If the tap beat the render, keep the picture and the explicit share
      // button in the editor. Never substitute a text-only share silently.
      openPost(answering);
    });
  }

  return slip => {
    current = slip;
    const post = buildPost(slip, false, base);
    quick = post;
    $('share').href = tweetLink(post);
    // Prepare one PNG while the visitor reads. Only devices with the file
    // sharing API need to do this before the first tap.
    const canPrepare = canSharePNG();
    $('xOptions').hidden = !(touch && canPrepare);
    $('editAnswer').hidden = !slip.action.draft;
    if (canPrepare) {
      post.preparing = true;
      requestAnimationFrame(async () => {
        if (post !== quick) return;
        try {
          const card = await prepareCard(slip);
          if (card && post === quick) post.file = imageFile(card);
        } catch { /* Sharing the link still works. */ }
        finally {
          post.preparing = false;
          if (post === quick && !attachment(post)) $('xOptions').hidden = true;
        }
      });
    }
    $('answer').hidden = !slip.action.draft;
    if (slip.action.draft) $('answer').href = tweetLink(buildPost(slip, true, base));
    else $('answer').removeAttribute('href');
  };
}
