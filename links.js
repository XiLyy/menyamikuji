'use strict';

const shareHashtags = '#めにゃみくじ2027 #ねえねえめいにゃ';

// The homepage and static result pages can share their public URL without
// loading the draw logic, reading a collection, or pulling in an SNS SDK.
function tweetLink({ text, url }) {
  const intent = new URL('https://twitter.com/intent/tweet');
  intent.searchParams.set('text', text);
  intent.searchParams.set('url', url);
  return intent.href;
}

function textWithLink({ text, url }) {
  return [text.trim(), url].filter(Boolean).join('\n');
}

function lineLink(post) {
  return 'https://line.me/R/share?text=' + encodeURIComponent(textWithLink(post));
}

// Level 1 browsers may ignore an unrecognized files field when text is
// present, so test the file by itself before promising an image attachment.
function supportsShare(data) {
  if (typeof navigator.share !== 'function') return false;
  try {
    if (data.files && !navigator.canShare?.({ files: data.files })) return false;
    return !navigator.canShare || navigator.canShare(data);
  } catch {
    return false;
  }
}

async function sendToDevice(data) {
  if (!supportsShare(data)) return false;
  try {
    // This call must stay in the original tap on iOS.
    await navigator.share(data);
    return true;
  } catch (error) {
    // Cancelling the system sheet should never launch another app or dialog.
    return error?.name === 'AbortError';
  }
}

function setupPageSharing() {
  const $ = id => document.getElementById(id);
  const meta = key => document.querySelector('meta[property="og:' + key + '"]').content;
  const shared = document.body.classList.contains('shared-page');
  const page = {
    url: meta('url'),
    text: (shared ? meta('title') : '今日のめにゃっこ運はどうかにゃ？') + '\n' + shareHashtags,
  };
  const dialog = $('links');
  const field = $('linkValue');
  const status = $('linkStatus');
  const button = $('pageShare');
  function openLinks(post) {
    const isSite = !shared && post.url === page.url;
    $('linksTitle').textContent = isSite ? 'めにゃみくじをシェア' : '札のリンクをシェア';
    $('shareX').href = tweetLink(post);
    $('shareLine').href = lineLink(post);
    field.href = post.url;
    field.textContent = post.url.replace('https://', '');
    const copy = !!navigator.clipboard?.writeText;
    $('linkCopy').hidden = !copy;
    status.textContent = copy ? '' : 'リンクを長押ししてコピーできます。';
    const cover = $('linkCover');
    cover.replaceChildren();
    cover.hidden = true;
    // Load the OGP preview only on demand. The single-file edition stays offline.
    if (location.protocol !== 'file:' && navigator.onLine) {
      const image = new Image();
      image.alt = isSite ? 'めにゃみくじ' : '共有する札のプレビュー';
      // Reserve the preview's space so a slow download cannot move a tap target.
      image.width = 1200;
      image.height = isSite ? 630 : 600;
      image.onerror = () => { if (cover.contains(image)) cover.hidden = true; };
      cover.append(image);
      cover.hidden = false;
      image.src = isSite ? 'assets/ogp.jpg' : shared ? 'card.jpg' : new URL(post.url).pathname.slice(1) + 'card.jpg';
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  $('linkCopy').addEventListener('click', async () => {
    const value = field.href;
    try {
      await navigator.clipboard.writeText(value);
      if (dialog.open && field.href === value) status.textContent = 'リンクをコピーしました。';
    } catch {
      if (dialog.open && field.href === value) status.textContent = 'コピーできませんでした。リンクを長押ししてコピーしてください。';
    }
  });
  button.hidden = false;
  button.addEventListener('click', async () => {
    if (!(await sendToDevice(page)) && !button.hidden && !dialog.open) openLinks(page);
  });
  if (shared) {
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  }
  return openLinks;
}

if (typeof document !== 'undefined' && document.body.classList.contains('shared-page')) {
  setupPageSharing();
}
