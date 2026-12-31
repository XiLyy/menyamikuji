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

function tweetLink({ text, url }) {
  const intent = new URL('https://twitter.com/intent/tweet');
  intent.searchParams.set('text', text);
  intent.searchParams.set('url', url);
  return intent.href;
}

function setupSharing(prepareCard) {
  const $ = id => document.getElementById(id);
  const base = document.querySelector('meta[property="og:url"]').content;
  const dialog = $('post');
  let current;
  let active;

  function status(message) {
    $('postStatus').textContent = message;
  }

  function withLink() {
    return [active.text.trim(), active.url].filter(Boolean).join('\n');
  }

  // A single text value keeps the link with the draft in file share sheets.
  function shareData() {
    return { files: [active.file], text: withLink() };
  }

  function canShareImage() {
    try {
      return !!(active.file && navigator.share && navigator.canShare?.(shareData()));
    } catch {
      return false;
    }
  }

  function fitDraft() {
    const field = $('postText');
    field.style.height = 'auto';
    field.style.height = (field.scrollHeight + 2) + 'px';
  }

  async function openPost(answering) {
    const slip = current;
    const post = buildPost(slip, answering, base);
    active = post;
    $('postTitle').textContent = answering ? 'Xで答える' : 'Xで結果をシェア';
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
      if (window.File && navigator.share) {
        post.file = new File([card.blob], card.filename, { type: 'image/png' });
      }
      $('nativeShare').hidden = !canShareImage();
      if (!$('nativeShare').hidden) {
        status('共有先でXを選んでください。投稿前に画像と文面をご確認ください。');
      } else if (!$('copyImage').hidden) {
        status('画像を添付するには「画像をコピー」を押して、Xの投稿欄に貼り付けてください。');
      } else {
        status('「画像を保存」で保存した札を、Xの投稿画面で添付できます。');
      }
    } catch {
      if (active !== post) return;
      $('imageStatus').textContent = '画像を作れませんでした';
      status('文とリンクだけでもXの投稿画面を開けます。');
    }
  }

  $('postText').addEventListener('input', () => {
    fitDraft();
    active.text = $('postText').value;
    $('openX').href = tweetLink(active);
  });

  async function copy(what) {
    const post = active;
    try {
      if (what === 'image') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': post.blob })]);
        if (active === post) status('画像をコピーしました。Xの投稿欄に貼り付けてください。');
      } else {
        await navigator.clipboard.writeText(what === 'url' ? post.url : withLink());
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
    // Invoke share directly during the tap. The PNG was prepared on dialog open.
    try {
      await navigator.share(shareData());
    } catch (error) {
      if (active === post && error.name !== 'AbortError') {
        status('端末で共有できませんでした。画像を保存して、Xの投稿画面で添付してください。');
      }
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
    $('share').href = tweetLink(buildPost(slip, false, base));
    $('answer').hidden = !slip.action.draft;
    if (slip.action.draft) $('answer').href = tweetLink(buildPost(slip, true, base));
    else $('answer').removeAttribute('href');
  };
}
