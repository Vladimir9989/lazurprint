#!/usr/bin/env node
/**
 * Сборка «Именного журнала» из данных героя (JSON) по шаблону src/resources/magazine-pages.{js,css}.
 *
 *   node tools/magazine-build.js [данные.json] --pdf out.pdf [--cmyk]   — печатный PDF (полосы по одной, с вылетами)
 *   node tools/magazine-build.js [данные.json] --preview out.html        — все полосы с направляющими, смотреть в браузере
 *   node tools/magazine-build.js [данные.json] --landing                  — картинки примера для страницы услуги
 *                                                                          (mz-sample-*.webp; у героя с d.hero — mz-sample-<герой>-*.webp)
 *   (макет на согласование с водяным знаком — tools/magazine-proof.js, функция buildProof)
 *   node tools/magazine-build.js [данные.json] --anketa                   — миниатюры полос по рубрикам для анкеты
 *                                                                          (src/images/img/magazine/anketa/<рубрика>.webp, номер на 32)
 *
 * Данные по умолчанию — tools/magazine/sample-hero.json (папа); ещё sample-mama / sample-babushka / sample-dedushka.json. Пути к фото — от src/;
 * у черновика из админки (draft.json в распакованном ZIP заявки) пути photos/<роль>/<файл> — от папки с JSON.
 * Порядок полос — карта номера pageMaps[d.pages || 16] из src/resources/magazine-data.json.
 * --pages 16|24|32 — объём номера (иначе d.pages или 16). Готовы номера на 16 и 24 полосы; рубрики 32
 * (stories, friends, photos2, crossword, пожелания на 3 полосы) — пока нет, сборка предупредит и пропустит.
 * Нужны playwright (+ chromium), pdf-lib; для --cmyk — Ghostscript (см. tools/magazine-pdf.js).
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL, fileURLToPath } = require('url');
const MP = require('../src/resources/magazine-pages.js');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const SPREAD_SHIFT = 794; // правая полоса разворота: сдвиг на ширину обрезной полосы (805 − 11 вылет)

function pageDoc(body, extraCss = '') {
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<base href="${pathToFileURL(SRC + path.sep).href}">
<link rel="stylesheet" href="resources/magazine-pages.css">
<style>html,body{margin:0;padding:0;background:#fff}${extraCss}</style>
</head><body>${body}</body></html>`;
}

/** Рубрика карты → функция шаблона. Разворот — если в карте у рубрики 2 полосы. */
const RENDER = {
  cover: MP.cover, ad: MP.reklama, contents: MP.contents, editor: MP.editor, dossier: MP.dossier,
  talk: MP.blizkie, then_now: MP.togda, numbers: MP.cifry, hobby: MP.hobby, family: MP.family,
  wishes: MP.wishes, diploma: MP.diploma, back: MP.back,
  work: MP.work, style: MP.style, kitchen: MP.kitchen, quiz: MP.quiz, horoscope: MP.horoscope,
  stories: MP.stories, friends: MP.friends, photos2: MP.album, crossword: MP.crossword,
};
const SPREAD_ONLY = new Set(['talk', 'then_now', 'family', 'stories', 'photos2']); // эти рубрики всегда разворотом

function pageMap(d) {
  const data = JSON.parse(fs.readFileSync(path.join(SRC, 'resources', 'magazine-data.json'), 'utf8'));
  const map = data.pageMaps[String(d.pages || 16)];
  if (!map) throw new Error(`нет карты номера на ${d.pages} полос`);
  return map;
}

/** Полосы номера по карте: [{ n, html, spread }]. Неготовые рубрики пропускаются с предупреждением. */
function renderPages(d, opts = {}) {
  const map = pageMap(d);
  const out = [];
  let ad = 0;
  for (const m of map) {
    const fn = RENDER[m.rubric];
    const where = `полоса ${m.pages.join('–')} «${m.rubric}»`;
    if (!fn) { console.warn(`[предупр.] ${where} — шаблона пока нет, пропущена`); continue; }
    if (m.pages.length === 3 && m.rubric === 'wishes') {
      // пожелания на 3 полосы: разворот + полоса-продолжение
      const o = { map, guides: !!opts.guides };
      out.push({ n: m.pages[0], spread: true, html: fn(d, Object.assign({ page: m.pages[0], spread: true, part: 1 }, o)) });
      out.push({ n: m.pages[2], spread: false, html: fn(d, Object.assign({ page: m.pages[2], part: 2 }, o)) });
      continue;
    }
    if (m.pages.length > 2) { console.warn(`[предупр.] ${where} — вариант на ${m.pages.length} полосы пока не сделан, пропущена`); continue; }
    const spread = m.pages.length === 2;
    if (spread !== SPREAD_ONLY.has(m.rubric) && !['hobby', 'wishes'].includes(m.rubric)) {
      console.warn(`[предупр.] ${where} — шаблон рассчитан на ${SPREAD_ONLY.has(m.rubric) ? 'разворот' : 'одну полосу'}`);
    }
    if (m.rubric === 'ad') {
      ad += 1;
      if (ad > 1 && !d['reklama' + ad]) { console.warn(`[предупр.] ${where} — нет данных reklama${ad}, пропущена`); continue; }
    }
    if (m.rubric === 'crossword' && !opts.quiet) {
      const cw = MP.layoutCrossword((d.crossword || {}).words);
      if (cw.skipped.length) console.warn(`[предупр.] ${where} — не встали в сетку: ${cw.skipped.map((w) => w.a).join(', ')}`);
    }
    out.push({ n: m.pages[0], spread, html: fn(d, { page: m.pages[0], map, spread, ad, guides: !!opts.guides }) });
  }
  return out;
}

/** Печать: полосы по одной. Развороты режутся на две полосы с общим вылетом у корешка. */
function printPages(d) {
  const sheet = (html) => `<section class="mz-print">${html}</section>`;
  const half = (html, right) => `<section class="mz-print"><div style="margin-left:${right ? -SPREAD_SHIFT : 0}px">${html}</div></section>`;
  return renderPages(d).map((p) => (p.spread ? half(p.html, false) + half(p.html, true) : sheet(p.html))).join('\n');
}

async function withPage(html, fn) {
  const { chromium } = require('playwright');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mz-build-'));
  const file = path.join(tmp, 'page.html');
  fs.writeFileSync(file, html);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1700, height: 1200 } });
    await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await fn(page, file);
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function buildPdf(d, out, cmyk) {
  const { buildPdf: toPdf } = require('./magazine-pdf.js');
  const css = 'html,body{width:216mm;overflow:hidden}.mz-print{position:relative;width:216mm;height:303mm;overflow:hidden;overflow:clip;contain:strict;page-break-after:always;break-after:page}'
    + '.mz-print .mzj-sheet,.mz-print .mzj-spread{transform-origin:0 0}';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mz-pdf-'));
  try {
    const pd = await photosToJpeg(d, tmp);
    const file = path.join(tmp, 'journal.html');
    fs.writeFileSync(file, pageDoc(printPages(pd), css));
    await checkOverflow(d);
    await toPdf(file, out, { cmyk });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/**
 * Проверка вёрстки: текст, который вылез из своей рамки (вниз или колонками вбок).
 * Печатает номера полос; сборку не останавливает.
 */
async function checkOverflow(d, quiet) {
  const pages = renderPages(d);
  const body = pages.map((p) => `<div class="mz-chk" data-n="${p.n}">${p.html}</div>`).join('');
  let result = [];
  await withPage(pageDoc(body), async (page) => {
    const bad = await page.evaluate(() => {
      const sel = '.mzj-in, .mzj-card, .mzj-pageR, .mzj-pageL, .mzj-hb-left, .mzj-notes, .mzj-text, .mzj-letter, .mzj-fields, .mzj-dp-in, .mzj-toc, .mzj-steps, .mzj-fr-list, .mzj-cw-clues, .mzj-sr .mzj-text';
      const out = [];
      document.querySelectorAll('.mz-chk').forEach((box) => {
        box.querySelectorAll(sel).forEach((e) => {
          // небольшой запас: повёрнутые карточки и фото «Тогда и сейчас» выступают на несколько px намеренно
          if (e.scrollHeight > e.clientHeight + 4 || e.scrollWidth > e.clientWidth + 12) {
            out.push(`полоса ${box.dataset.n}: ${e.className.split(' ').pop()} — ${e.scrollWidth}×${e.scrollHeight} в рамке ${e.clientWidth}×${e.clientHeight}`);
          }
        });
      });
      return out;
    });
    result = bad;
    if (quiet) return;
    if (bad.length) console.warn('[предупр.] текст не помещается:\n  ' + bad.join('\n  '));
    else console.log('Вёрстка: переполнений нет');
  });
  return result;
}

/**
 * Фото для печати → JPEG q92 во временной папке. Chromium вставляет JPEG в PDF как есть,
 * а webp/png — без сжатия (разворот «Тогда и сейчас» весил 12 МБ вместо 1,6).
 * Если есть исходник ChatGPT в полном размере (docs/image-prompts/out/imennoy-zhurnal/<имя>.png) — берём его.
 */
async function photosToJpeg(d, tmp) {
  const sharp = require('./img-tools/node_modules/sharp');
  const origDir = path.join(ROOT, 'docs', 'image-prompts', 'out', 'imennoy-zhurnal');
  const map = new Map();
  const walk = (v) => {
    if (typeof v === 'string' && /\.(webp|png|jpe?g)$/i.test(v)) map.set(v, null);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(d);
  let i = 0;
  for (const rel of map.keys()) {
    // исходник ChatGPT в полном размере: папа — out/imennoy-zhurnal/mz-*.png, герои — out/imennoy-zhurnal-geroi/<герой>-*.png
    const png = path.basename(rel).replace(/\.\w+$/, '.png');
    const orig = [path.join(origDir, png), path.join(origDir + '-geroi', png.replace(/^mz-/, ''))].find((f) => fs.existsSync(f));
    const src = orig || (rel.startsWith('file:') ? fileURLToPath(rel) : path.join(SRC, rel));
    if (!fs.existsSync(src)) { console.warn(`[предупр.] нет фото: ${rel}`); continue; }
    const dst = path.join(tmp, `photo-${++i}.jpg`);
    await sharp(src).flatten({ background: '#ffffff' }).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toFile(dst);
    map.set(rel, pathToFileURL(dst).href);
  }
  const swap = (v) => {
    if (typeof v === 'string') return map.get(v) || v;
    if (Array.isArray(v)) return v.map(swap);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)]));
    return v;
  };
  return swap(d);
}

function buildPreview(d, out) {
  const body = `<div style="display:flex;flex-direction:column;gap:40px;padding:40px;background:#888;align-items:flex-start">
${['gloss', 'business', 'retro'].map((s) => MP.cover(d, { style: s, guides: true })).join('')}
${renderPages(d, { guides: true }).filter((p) => p.n !== 1).map((p) => p.html).join('')}</div>`;
  const html = pageDoc(body, '.mzj-sheet,.mzj-spread{box-shadow:0 10px 30px rgba(0,0,0,.4)}')
    .replace(/<base href="[^"]*">/, `<base href="${pathToFileURL(SRC + path.sep).href}">`);
  fs.writeFileSync(out, html);
  console.log(`Готово: ${out} (открыть в браузере; розовый пунктир — обрез, голубая линия — безопасное поле)`);
}

/**
 * Картинки примера для страницы услуги: развороты без вылетов, webp.
 * Папа — mz-sample-*.webp, другие герои (d.hero) — mz-sample-<герой>-*.webp (переключатель героя на странице).
 */
async function buildLanding(d) {
  const sharp = require('./img-tools/node_modules/sharp');
  const outDir = path.join(SRC, 'images', 'img', 'magazine');
  const B = 11; // вылет, px
  const pre = d.hero && d.hero !== 'papa' ? `mz-sample-${d.hero}-` : 'mz-sample-';
  const shots = [
    { name: pre + 'cover', html: MP.cover(d), w: 816, single: true },
    { name: pre + 'blizkie', html: MP.blizkie(d), w: 1610 },
    { name: pre + 'togda', html: MP.togda(d), w: 1610 },
    { name: pre + 'cifry-reklama', html: `<div style="display:flex">${MP.cifry(d)}${MP.reklama(d)}</div>`, w: 1632, pair: true },
  ];
  for (const s of shots) {
    await withPage(pageDoc(`<div id="shot" style="width:${s.w}px">${s.html}</div>`), async (page) => {
      const el = await page.$('#shot');
      const box = await el.boundingBox();
      const buf = await page.screenshot({ clip: { x: box.x, y: box.y, width: s.w, height: 1145 }, type: 'png' });
      // без вылетов: разворот 11..1599; пара отдельных полос — у каждой срезаем свои вылеты
      let img = sharp(buf);
      if (s.single) {
        img = img.extract({ left: B, top: B, width: 794, height: 1123 });
      } else if (s.pair) {
        const left = await sharp(buf).extract({ left: B, top: B, width: 794, height: 1123 }).toBuffer();
        const right = await sharp(buf).extract({ left: 816 + B, top: B, width: 794, height: 1123 }).toBuffer();
        const joined = await sharp({ create: { width: 1588, height: 1123, channels: 3, background: '#ffffff' } })
          .composite([{ input: left, left: 0, top: 0 }, { input: right, left: 794, top: 0 }]).png().toBuffer();
        img = sharp(joined);
      } else {
        img = img.extract({ left: B, top: B, width: 1588, height: 1123 });
      }
      const file = path.join(outDir, s.name + '.webp');
      const info = await img.resize({ width: s.single ? 794 : 1400 }).webp({ quality: 82 }).toFile(file);
      console.log(`${path.relative(ROOT, file)} ${info.width}×${info.height} ${Math.round(info.size / 1024)} КБ`);
    });
  }
}

/** Миниатюры готовых полос для экранов рубрик в анкете: по одной на рубрику, из номера на 24 полосы. */
async function buildAnketa(d) {
  const sharp = require('./img-tools/node_modules/sharp');
  const outDir = path.join(SRC, 'images', 'img', 'magazine', 'anketa');
  fs.mkdirSync(outDir, { recursive: true });
  const B = 11;
  const seen = new Set();
  const pages = renderPages(Object.assign({}, d, { pages: 32 }), { quiet: true });
  const map = pageMap({ pages: 32 });
  const byPage = new Map(map.map((m) => [m.pages[0], m.rubric]));
  // только рубрики с вопросами анкеты (служебные — друзья, фотоальбом, кроссворд — собирает редакция)
  const data = JSON.parse(fs.readFileSync(path.join(SRC, 'resources', 'magazine-data.json'), 'utf8'));
  const asked = new Set(data.rubrics.map((r) => r.id));
  for (const p of pages) {
    const rubric = byPage.get(p.n);
    if (!rubric || seen.has(rubric) || !asked.has(rubric)) continue;
    seen.add(rubric);
    const w = p.spread ? 1610 : 816;
    await withPage(pageDoc(`<div id="shot" style="width:${w}px">${p.html}</div>`), async (page) => {
      const el = await page.$('#shot');
      const box = await el.boundingBox();
      const buf = await page.screenshot({ clip: { x: box.x, y: box.y, width: w, height: 1145 }, type: 'png' });
      const img = sharp(buf).extract({ left: B, top: B, width: p.spread ? 1588 : 794, height: 1123 });
      const file = path.join(outDir, rubric + '.webp');
      const info = await img.resize({ width: p.spread ? 760 : 380 }).webp({ quality: 78 }).toFile(file);
      console.log(`${path.relative(ROOT, file)} ${info.width}×${info.height} ${Math.round(info.size / 1024)} КБ`);
    });
  }
}

/**
 * Черновик из админки (draft.json, «Собрать черновик (ИИ)»): фото клиента — пути photos/<роль>/<файл>
 * от папки с JSON (распакованный ZIP «Всё для вёрстки»). Переводим их в file:// — шаблон и печать найдут.
 */
function clientPhotos(d, dir) {
  const swap = (v) => {
    if (typeof v === 'string' && /^photos\//.test(v)) {
      const f = path.join(dir, v);
      if (fs.existsSync(f)) return pathToFileURL(f).href;
      console.warn(`[предупр.] нет фото клиента: ${v}`);
      return v;
    }
    if (Array.isArray(v)) return v.map(swap);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)]));
    return v;
  };
  return swap(d);
}

/** Рубрики, для которых ИИ не нашёл материала ({"empty": true}) — их надо дописать руками или заменить. */
function emptyWarn(d) {
  const empty = Object.keys(d).filter((k) => d[k] && typeof d[k] === 'object' && d[k].empty === true);
  if (empty.length) console.warn(`[предупр.] нет материала (empty): ${empty.join(', ')} — дописать или заменить рубрику`);
  if (Array.isArray(d._check) && d._check.length) console.log(`Проверить у клиента (${d._check.length}):\n  ` + d._check.join('\n  '));
}

async function main() {
  const argv = process.argv.slice(2);
  const val = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const flags = new Set(['--pdf', '--preview', '--pages']);
  const dataFile = argv.find((a, i) => a.endsWith('.json') && !flags.has(argv[i - 1])) || path.join(__dirname, 'magazine', 'sample-hero.json');
  const d = clientPhotos(JSON.parse(fs.readFileSync(dataFile, 'utf8')), path.dirname(path.resolve(dataFile)));
  if (val('--pages')) d.pages = Number(val('--pages'));
  emptyWarn(d);
  let did = false;
  if (val('--pdf')) { await buildPdf(d, path.resolve(val('--pdf')), argv.includes('--cmyk')); did = true; }
  if (val('--preview')) { buildPreview(d, path.resolve(val('--preview'))); did = true; }
  if (argv.includes('--landing')) { await buildLanding(d); did = true; }
  if (argv.includes('--anketa')) { await buildAnketa(d); did = true; }
  if (!did) {
    console.error('Использование: node tools/magazine-build.js [данные.json] [--pages 16|24|32] --pdf out.pdf [--cmyk] | --preview out.html | --landing | --anketa');
    process.exit(1);
  }
}

/**
 * Макет на согласование (tools/magazine-proof.js): каждая полоса или разворот — JPEG без вылетов, уменьшенный,
 * с водяным знаком по диагонали. Возвращает [{ file, pages: [n] | [n, n+1] }].
 */
async function buildProof(d, outDir, mark) {
  const sharp = require('./img-tools/node_modules/sharp');
  const { chromium } = require('playwright');
  fs.mkdirSync(outDir, { recursive: true });
  const B = 11;
  const pages = renderPages(d);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mz-proof-'));
  const file = path.join(tmp, 'proof.html');
  fs.writeFileSync(file, pageDoc(pages.map((p, i) => `<div id="p${i}" style="width:${p.spread ? 1610 : 816}px;margin-bottom:40px">${p.html}</div>`).join('')));
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wm = (w, h) => {
    const rows = [];
    for (let y = -h; y < h * 2; y += 210) {
      for (let x = -w; x < w * 2; x += 1050) rows.push(`<text x="${x + ((y / 210) % 2 ? 525 : 0)}" y="${y}">${esc(mark)}</text>`);
    }
    return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g transform="rotate(-30 ${w / 2} ${h / 2})" `
      + `font-family="Arial, sans-serif" font-size="32" font-weight="bold" fill="#fff" fill-opacity="0.22" stroke="#000" stroke-opacity="0.16" stroke-width="1.2">${rows.join('')}</g></svg>`);
  };
  const out = [];
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1700, height: 1200 } });
    await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const el = await page.$('#p' + i);
      const buf = await el.screenshot({ type: 'png' });
      const w = p.spread ? 1588 : 794;
      const outW = p.spread ? 1500 : 750; // экранный размер: читается, для печати не годится
      const base = await sharp(buf).extract({ left: B, top: B, width: w, height: 1123 }).resize({ width: outW }).toBuffer();
      const meta = await sharp(base).metadata();
      const name = String(p.n).padStart(2, '0') + '.jpg';
      await sharp(base).composite([{ input: wm(meta.width, meta.height) }]).jpeg({ quality: 72 }).toFile(path.join(outDir, name));
      out.push({ file: name, pages: p.spread ? [p.n, p.n + 1] : [p.n] });
    }
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return out;
}

module.exports = { renderPages, buildProof, buildPdf, buildPreview, checkOverflow, clientPhotos, emptyWarn };

if (require.main === module) main().catch((e) => { console.error(e.stack || e); process.exit(1); });
