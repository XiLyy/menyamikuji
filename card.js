'use strict';

// Used on the interactive site and when generating the public result pages.
function renderSlip(slip, imageURL) {
  const $ = id => document.getElementById(id);
  $('lotNumber').textContent = '第' + slip.id + '番';
  $('rank').textContent = slip.rank;
  $('rank').classList.toggle('long', slip.rank.length > 2);
  $('charm').src = imageURL;
  for (const part of ['message', 'fan', 'item', 'color']) $(part).textContent = slip[part];
  $('swatch').style.backgroundColor = slip.swatch;
  $('topic').textContent = slip.action.topic;
  $('actionTag').textContent = slip.action.tag;
  $('ending').textContent = slip.action.ending;
}

// Render at a fixed size so the saved card is independent of the viewport.
async function makeFortuneCard(slip, titleURL, charmURL) {
  const bitmap = async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  };
  const [logo, charm, background] = await Promise.all([
    bitmap(titleURL), bitmap(charmURL), bitmap('assets/shrine-portrait.webp'),
    document.fonts.load('700 40px Maru'), document.fonts.load('900 40px Maru'),
    document.fonts.load('400 96px Yuji'),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext('2d');
  const ink = '#5d3022';
  const red = '#bd3223';
  const gold = '#cea057';
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  function text(value, x, y, size, fill = ink, weight = 700, width = 870) {
    c.fillStyle = fill;
    c.font = weight + ' ' + size + 'px ' + (weight === 400 ? 'Yuji, serif' : 'Maru, sans-serif');
    c.fillText(value, x, y, width);
  }
  function rect(x, y, w, h, radius, color, line = 0) {
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    if (line) {
      c.lineWidth = line;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function flower(x, y, radius) {
    c.save();
    c.translate(x, y);
    c.fillStyle = '#ed9185';
    for (let i = 0; i < 5; i++) {
      c.rotate(Math.PI * 2 / 5);
      c.beginPath();
      c.ellipse(0, -radius * .55, radius * .4, radius * .57, 0, 0, 2 * Math.PI);
      c.fill();
    }
    c.fillStyle = '#fff1bd';
    c.beginPath();
    c.arc(0, 0, radius * .25, 0, 2 * Math.PI);
    c.fill();
    c.restore();
  }

  // Preserve the painted flowers at the two edges of the portrait background.
  const width = background.naturalWidth;
  const height = background.naturalHeight;
  c.drawImage(background, 0, 0, width, 340, 0, 0, 1080, 312);
  c.drawImage(background, 0, 340, width, height - 630, 0, 312, 1080, 815);
  c.drawImage(background, 0, height - 290, width, 290, 0, 1127, 1080, 223);
  const halo = c.createRadialGradient(540, 101, 110, 540, 101, 480);
  halo.addColorStop(0, '#fff4df');
  halo.addColorStop(.6, '#fff4dfe0');
  halo.addColorStop(1, '#fff4df00');
  c.fillStyle = halo;
  c.fillRect(0, 0, 1080, 590);
  c.fillStyle = '#fff6e89c';
  c.fillRect(0, 1234, 1080, 116);
  c.drawImage(logo, 240, -16, 600, 200);
  c.save();
  c.shadowColor = '#96420f38';
  c.shadowBlur = 28;
  c.shadowOffsetY = 10;
  rect(75, 165, 930, 1084, 24, '#fff9ec');
  c.restore();
  rect(89, 179, 902, 1056, 15, gold, 3);
  rect(98, 188, 884, 1038, 10, '#cf5d42', 3);
  for (const x of [99, 981]) {
    for (const y of [189, 1225]) flower(x, y, 22);
  }
  text('第' + slip.id + '番', 345, 269, 37, '#97572f');
  text(slip.rank, 345, 381, slip.rank.length > 2 ? 94 : 160, red, 400, 408);
  rect(180, 488, 130, 2, 1, gold);
  rect(380, 488, 130, 2, 1, gold);
  flower(345, 490, 21);

  c.save();
  c.translate(745, 369);
  c.scale(.87, .87);
  c.rotate(.055);
  c.shadowColor = '#7e380d55';
  c.shadowBlur = 13;
  c.shadowOffsetY = 5;
  rect(-163, -163, 326, 326, 1, '#fff');
  c.shadowColor = 'transparent';
  c.drawImage(charm, -151, -151, 302, 302);
  c.rotate(-.1);
  rect(-74, -180, 148, 38, 1, '#f4c269df');
  c.restore();

  const lines = slip.message.split('\n');
  lines.forEach((line, i) => text(line, 540, 634 + (i-1)*60, 40, ink, 700, 808));
  rect(146, 749, 788, 2, 1, gold);
  rect(151, 771, 222, 59, 14, red);
  text('めにゃっこ運', 262, 801, 30, 'white');
  text(slip.fan, 660, 801, 35, ink, 700, 540);
  rect(146, 851, 788, 2, 1, '#e5bf8f');
  rect(539, 875, 2, 100, 1, '#e5bf8f');
  text('ラッキーアイテム', 340, 896, 29, '#a04630');
  text('ラッキーカラー', 740, 896, 29, '#a04630');
  text(slip.item, 340, 951, 38, ink, 900, 365);
  text(slip.color, 766, 951, 38, ink, 900, 315);
  const x = 766 - Math.min(c.measureText(slip.color).width, 315)/2 - 53;
  rect(x, 932, 38, 38, 19, slip.swatch);
  rect(x, 932, 38, 38, 19, '#7b452644', 2);

  rect(146, 1026, 195, 2, 1, gold);
  rect(739, 1026, 195, 2, 1, gold);
  flower(374, 1027, 16);
  flower(706, 1027, 16);
  text('新春の開運お題', 540, 1027, 34, red, 900);
  const { topic, tag, ending } = slip.action;
  text(topic, 540, 1094, 36, ink);
  if (tag) {
    // Center both parts of the line, including the space after the hashtag.
    c.font = '900 35px Maru';
    const tagWidth = c.measureText(tag).width;
    c.font = '700 35px Maru';
    const endingWidth = c.measureText(ending).width;
    text(tag, 540 - (endingWidth + 12)/2, 1151, 35, red, 900);
    text(ending, 540 + (tagWidth + 12)/2, 1151, 35, ink);
  } else {
    text(ending, 540, 1151, 35, ink);
  }
  text('濵川明那さんを応援する非公式ファンおみくじ', 540, 1297, 27, '#733623');
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png');
  });

  const url = URL.createObjectURL(blob);
  // Offline WebKit may allow blob downloads but block decoding blob URLs.
  // In that case keep the download and display pixels directly from the canvas.
  let preview = url;
  if (navigator.onLine) {
    const image = new Image();
    image.src = url;
    try { await image.decode(); }
    catch { preview = canvas.toDataURL('image/png'); }
  } else {
    preview = canvas.toDataURL('image/png');
  }
  return { blob, url, preview };
}
