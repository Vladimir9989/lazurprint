// Генератор вариантов баннеров Е1 (3 варианта x 2 размера). Запуск:
//   NODE_PATH=<папка с node_modules sharp и qrcode> node variants/build.js
// Фото берутся из src/images/Новая продукция/, результат — variants/v1..v3/b300x250|b240x400/.
const fs = require('fs'), path = require('path');
const sharp = require('sharp'), QR = require('qrcode');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const PH = [
  path.join(ROOT, 'src/images/Новая продукция/FAA7C711-1AEC-4627-B68C-BEB0AFEA9E3A.jpg'),
  path.join(ROOT, 'src/images/Новая продукция/handled_14926E3E-B487-4CFE-AD6B-F6A219294A3F_1080_1920_80.jpg')];
const QR_URL = 'https://lazurprint.ru/articles111.html?utm_source=e1';
const PHONE = '+7 (343) 227-23-23';
const SLIDES = [
  { h: 'Ваш бренд в каждом дне', sub: 'Печатаем календари, которые работают на вас' },
  { h: 'Время печатать успех!', sub: 'Календари, которые приносят удачу' }];

function qrSvg(k) { // k — пикселей на модуль; тихая зона 2 модуля
  const m = QR.create(QR_URL, { errorCorrectionLevel: 'L' }).modules, n = m.size, q = 2, T = (n + 2 * q) * k;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n;) {
    if (!m.get(y, x)) { x++; continue; }
    let x0 = x; while (x < n && m.get(y, x)) x++;
    d += `M${(x0 + q) * k} ${(y + q) * k}h${(x - x0) * k}v${k}h${-(x - x0) * k}z`;
  }
  return { size: T, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}" viewBox="0 0 ${T} ${T}" shape-rendering="crispEdges"><rect width="${T}" height="${T}" fill="#fff"/><path d="${d}" fill="#081f5c"/></svg>` };
}

// Геометрия: photo {w,h,pos:'right'|'top'}, остальное — CSS-строки (в пикселях баннера).
const V = {
  v1: { name: 'Всё сразу: короткий слоган, Лазурь, телефон, QR', qr: 2, sub: false,
    b300x250: { W: 300, H: 250, photo: { w: 118, h: 248, side: 'right' },
      css: `.h{left:12px;top:26px;width:158px;font-size:17px;line-height:1.15}
.qr{left:12px;bottom:36px}.brand{left:86px;bottom:36px}.brand i{font-size:9px}.brand b{font-size:19px}
.ph{left:12px;bottom:11px;font-size:13px}` },
    b240x400: { W: 240, H: 400, photo: { w: 238, h: 212, side: 'top' },
      css: `.h{left:12px;top:222px;width:216px;font-size:17px;line-height:1.15}
.qr{left:12px;top:266px}.brand{left:90px;top:272px}.brand i{font-size:10px}.brand b{font-size:25px}
.ph{left:12px;bottom:12px;font-size:15px}` } },
  v2: { name: 'Без QR: фото крупно, слоган с подзаголовком, Лазурь крупно, телефон', qr: 0, sub: true,
    b300x250: { W: 300, H: 250, photo: { w: 120, h: 248, side: 'right' },
      css: `.h{left:12px;top:24px;width:160px;font-size:16px;line-height:1.15}
.sub{left:12px;top:90px;width:160px;font-size:10px;line-height:1.25;color:#cfe0ff}
.brand{left:12px;bottom:40px}.brand i{font-size:10px}.brand b{font-size:26px}
.ph{left:12px;bottom:12px;font-size:14px}` },
    b240x400: { W: 240, H: 400, photo: { w: 238, h: 234, side: 'top' },
      css: `.h{left:12px;top:242px;width:216px;font-size:16px;line-height:1.15}
.sub{left:12px;top:280px;width:216px;font-size:10px;line-height:1.25;color:#cfe0ff}
.brand{left:12px;bottom:32px}.brand i{font-size:10px}.brand b{font-size:26px}
.ph{left:12px;bottom:10px;font-size:14px}` } },
  v3: { name: 'Крупный QR: короткий слоган, Лазурь, телефон, фото уже', qr: 3, sub: false,
    b300x250: { W: 300, H: 250, photo: { w: 92, h: 248, side: 'right' },
      css: `.h{left:12px;top:26px;width:165px;font-size:17px;line-height:1.15}
.qr{left:12px;bottom:34px}.brand{left:116px;bottom:34px}.brand i{font-size:9px}.brand b{font-size:18px}
.ph{left:12px;bottom:11px;font-size:13px}` },
    b240x400: { W: 240, H: 400, photo: { w: 238, h: 190, side: 'top' },
      css: `.h{left:12px;top:200px;width:216px;font-size:17px;line-height:1.15}
.qr{left:12px;top:244px}.brand{left:116px;top:250px}.brand i{font-size:10px}.brand b{font-size:21px}
.ph{left:12px;bottom:12px;font-size:15px}` } },
  v1b: { name: 'Вариант 1 + кнопка «Подробнее»', qr: 2, sub: false, btn: true,
    b300x250: { W: 300, H: 250, photo: { w: 118, h: 248, side: 'right' },
      css: `.h{left:12px;top:24px;width:158px;font-size:17px;line-height:1.15}
.qr{left:12px;top:86px}.brand{left:86px;top:96px}.brand i{font-size:9px}.brand b{font-size:19px}
.ph{left:12px;top:162px;font-size:13px}.btn{left:12px;bottom:12px}` },
    b240x400: { W: 240, H: 400, photo: { w: 238, h: 196, side: 'top' },
      css: `.h{left:12px;top:206px;width:216px;font-size:17px;line-height:1.15}
.qr{left:12px;top:240px}.brand{left:90px;top:246px}.brand i{font-size:10px}.brand b{font-size:25px}
.ph{left:12px;top:318px;font-size:15px}.btn{left:12px;bottom:14px}` } },
};

(async () => {
  for (const [vk, v] of Object.entries(V).filter(([k]) => !process.argv[2] || k === process.argv[2])) for (const sk of ['b300x250', 'b240x400']) {
    const g = v[sk], dir = path.join(__dirname, vk, sk); fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < 2; i++)
      await sharp(PH[i]).resize(g.photo.w * 2, g.photo.h * 2, { fit: 'cover', position: 'centre' }).jpeg({ quality: 76, mozjpeg: true }).toFile(path.join(dir, `s${i + 1}.jpg`));
    const q = v.qr ? qrSvg(v.qr) : null;
    if (q) fs.writeFileSync(path.join(dir, 'qr.svg'), q.svg);
    const pr = g.photo.side === 'right' ? 'right:0;top:0' : 'left:0;top:0';
    const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${g.W}">
<title>Лазурь — календари (${g.W}x${g.H}, ${vk})</title>
<style>
html,body{margin:0;padding:0;overflow:hidden;background:#081f5c}
*{box-sizing:border-box}
a{display:block;position:relative;width:${g.W}px;height:${g.H}px;overflow:hidden;background:#081f5c;border:1px solid #3E77FB;font-family:Arial,Helvetica,sans-serif;text-decoration:none;color:#fff}
.s{position:absolute;left:0;top:0;width:${g.W - 2}px;height:${g.H - 2}px}
.s img{position:absolute;${pr};display:block;width:${g.photo.w}px;height:${g.photo.h}px;object-fit:cover}
.s p{position:absolute;margin:0;font-weight:700}
.s1{animation:a1 8s infinite}
.s2{animation:a2 8s infinite}
@keyframes a1{0%,46%{opacity:1}52%,94%{opacity:0}100%{opacity:1}}
@keyframes a2{0%,46%{opacity:0}52%,94%{opacity:1}100%{opacity:0}}
.f{position:absolute;margin:0}
.qr{position:absolute}.qr img{display:block;width:${q ? q.size : 0}px;height:${q ? q.size : 0}px}
.brand{position:absolute}.brand i{display:block;font-style:normal;color:#9fb8ff;line-height:1.2}.brand b{display:block;letter-spacing:.5px;line-height:1.05}
.ph{position:absolute;font-weight:700;white-space:nowrap}
.btn{position:absolute;padding:8px 16px;border-radius:16px;background:linear-gradient(135deg,#3E77FB,#6de2eb);color:#081f5c;font-size:13px;font-weight:700;line-height:1}
${g.css.replace(/\.h\{/g, '.s p.h{').replace(/\.sub\{/g, '.s p.sub{')}
.s p.sub{font-weight:400}
</style>
</head>
<body>
<a href="%banner.reference_mrc_user1%" target="%banner.target%">
${SLIDES.map((s, i) => `  <div class="s s${i + 1}"><img src="s${i + 1}.jpg" alt=""><p class="h">${s.h}</p>${v.sub ? `<p class="sub">${s.sub}</p>` : ''}</div>`).join('\n')}
${q ? '  <div class="qr"><img src="qr.svg" alt=""></div>\n' : ''}  <div class="brand"><i>Типография</i><b>ЛАЗУРЬ</b></div>
  <div class="ph">${PHONE}</div>
${v.btn ? '  <div class="btn">Подробнее</div>\n' : ''}</a>
</body>
</html>
`;
    fs.writeFileSync(path.join(dir, 'index.html'), html);
  }
  console.log('ok');
})();
