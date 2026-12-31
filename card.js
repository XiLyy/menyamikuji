'use strict';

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
  c.fillRect(0, 1185, 1080, 165);
  c.drawImage(logo, 198, -3, 684, 228);
  c.save();
  c.shadowColor = '#96420f38';
  c.shadowBlur = 28;
  c.shadowOffsetY = 10;
  rect(75, 219, 930, 986, 24, '#fff9ec');
  c.restore();
  rect(89, 233, 902, 958, 15, gold, 3);
  rect(98, 242, 884, 940, 10, '#cf5d42', 3);
  for (const x of [99, 981]) {
    for (const y of [243, 1181]) flower(x, y, 22);
  }
  text('第' + slip.id + '番', 345, 346, 38, '#97572f');
  text(slip.rank, 345, 466, slip.rank.length > 2 ? 95 : 168, red, 400, 408);
  rect(180, 577, 130, 2, 1, gold);
  rect(380, 577, 130, 2, 1, gold);
  flower(345, 579, 21);

  c.save();
  c.translate(745, 453);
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
  lines.forEach((line, i) => text(line, 540, 758 + (i-(lines.length-1)/2)*62, 41, ink, 700, 808));
  rect(146, 889, 788, 2, 1, gold);
  rect(151, 917, 222, 63, 14, red);
  text('めにゃっこ運', 262, 949, 30, 'white');
  text(slip.fan, 660, 948, 35, ink, 700, 540);
  rect(146, 1006, 788, 2, 1, '#e5bf8f');
  rect(539, 1036, 2, 104, 1, '#e5bf8f');
  text('ラッキーアイテム', 340, 1056, 29, '#a04630');
  text('ラッキーカラー', 740, 1056, 29, '#a04630');
  text(slip.item, 340, 1118, 39, ink, 900, 365);
  text(slip.color, 766, 1118, 39, ink, 900, 315);
  const x = 766 - Math.min(c.measureText(slip.color).width, 315)/2 - 53;
  rect(x, 1099, 38, 38, 19, slip.swatch);
  rect(x, 1099, 38, 38, 19, '#7b452644', 2);
  text('濵川明那さんを応援する非公式ファンおみくじ', 540, 1273, 27, '#733623');
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png');
  });
}
