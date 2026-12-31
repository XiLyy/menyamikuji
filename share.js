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

function setupSharing(prepareCard) {
  const $ = id => document.getElementById(id);
  const base = document.querySelector('meta[property="og:url"]').content;
  const dialog = $('post');
  const openLinks = setupPageSharing();
  let quick;
  let current;
  let active;

  function status(message) {
    $('postStatus').textContent = message;
  }

  // Keep the public link with the caption even when sharing a file. Some
  // mobile share sheets discard a separate URL field on image shares.
  function attachment(post) {
    if (!post.file) return null;
    const data = { files: [post.file], text: textWithLink(post) };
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

  $('quickShare').addEventListener('click', async () => {
    const post = quick;
    // Never wait for an image before launching the system sheet. When a
    // tap beats the render, use the preview and its separate share button.
    if (post.preparing) return openPost(false, true);
    const data = attachment(post) || { text: post.text, url: post.url };
    if (!(await sendToDevice(data)) && post === quick && !$('result').hidden && !document.querySelector('dialog[open]')) {
      openLinks(post);
    }
  });

  function fitDraft() {
    const field = $('postText');
    field.style.height = 'auto';
    field.style.height = (field.scrollHeight + 2) + 'px';
  }

  async function openPost(answering, general = false) {
    const slip = current;
    const post = buildPost(slip, answering, base);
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
      if (setNativeButton(post)) {
        status(general ? '共有先を選んだら、送る前に画像と文面をご確認ください。'
          : '共有先でXを選んでください。投稿前に画像と文面をご確認ください。');
      } else if (!$('nativeShare').hidden) {
        status('この端末では文とリンクを共有できます。画像は保存してから添付してください。');
      } else if (!$('copyImage').hidden && !matchMedia('(pointer: coarse)').matches) {
        status('画像を添付するには「画像をコピー」を押して、Xの投稿欄に貼り付けてください。');
      } else {
        status('画像を保存して、Xの投稿画面で添付してください。スマホでは長押しでも保存できます。');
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
      status('端末で共有できませんでした。画像を保存して、Xの投稿画面で添付してください。');
    }
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    active = null;
    $('postText').value = '';
    $('openX').removeAttribute('href');
  });

  for (const button of [$('share'), $('answer')]) {
    button.addEventListener('click', event => {
      // Modified clicks still open the ordinary Web Intent with its card link.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openPost(button.id === 'answer');
    });
  }

  return slip => {
    current = slip;
    const post = buildPost(slip, false, base);
    quick = post;
    $('share').href = tweetLink(post);
    // Prepare one PNG while the visitor reads. Only devices with the file
    // sharing API need to do this before the first tap.
    if (canSharePNG()) {
      post.preparing = true;
      requestAnimationFrame(async () => {
        if (post !== quick || $('result').hidden) { post.preparing = false; return; }
        try {
          const card = await prepareCard(slip);
          if (card && post === quick) post.file = imageFile(card);
        } catch { /* Sharing the link still works. */ }
        finally { post.preparing = false; }
      });
    }
    $('answer').hidden = !slip.action.draft;
    if (slip.action.draft) $('answer').href = tweetLink(buildPost(slip, true, base));
    else $('answer').removeAttribute('href');
  };
}
