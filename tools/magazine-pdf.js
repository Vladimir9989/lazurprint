#!/usr/bin/env node
/**
 * Печатный PDF «Именного журнала» из HTML-шаблона полос.
 *
 *   node tools/magazine-pdf.js <полосы.html> <выход.pdf> [--cmyk]
 *   node tools/magazine-pdf.js --test <выход.pdf> [--cmyk]   — встроенные тестовые полосы
 *
 * Формат: A4 обрезной 210×297 + вылеты 3 мм = лист 216×303 мм.
 * В HTML каждая полоса — блок 216×303 мм с page-break-after; @page задаёт скрипт.
 * TrimBox/BleedBox ставит pdf-lib (без перепаковки), чтобы типография видела обрез.
 *
 * Цвет: по умолчанию RGB — цифровая машина переводит сама (Владимир, 2026-12-05).
 * --cmyk — перевод в DeviceCMYK через Ghostscript, для сравнения на пробной печати (файл тяжелее).
 *
 * Нужны: devDependencies playwright (+ `npx playwright install chromium`), pdf-lib;
 * для --cmyk — Ghostscript для Windows (C:\Program Files\gs\gs*\bin\gswin64c.exe).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const MM = 72 / 25.4;          // pt в мм
const BLEED = 3;               // мм
const TRIM_W = 210, TRIM_H = 297;
const SHEET_W = TRIM_W + 2 * BLEED, SHEET_H = TRIM_H + 2 * BLEED;

function findGhostscript() {
  const root = 'C:/Program Files/gs';
  if (!fs.existsSync(root)) return null;
  const vers = fs.readdirSync(root).filter((d) => d.startsWith('gs')).sort().reverse();
  for (const v of vers) {
    const exe = path.join(root, v, 'bin', 'gswin64c.exe');
    if (fs.existsSync(exe)) return exe;
  }
  return null;
}

function testHtml() {
  const page = (bg, fg, title, body) => `
  <section class="page" style="background:${bg};color:${fg}">
    <div class="safe"></div>
    <div class="trim"></div>
    <h1>${title}</h1>
    <div class="cols">${body}</div>
    <div class="folio">Тестовая полоса · вылет ${BLEED} мм · поле 10 мм</div>
  </section>`;
  const text = 'Николай Иванович тридцать лет отработал инженером-энергетиком на одном заводе. '
    + 'Его щуку на семь килограммов до сих пор никто не видел, но все о ней знают. ';
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; }
    body { font-family: Georgia, 'Times New Roman', serif; }
    .page { width: ${SHEET_W}mm; height: ${SHEET_H}mm; position: relative; overflow: hidden;
            page-break-after: always; break-after: page; }
    .trim { position: absolute; inset: ${BLEED}mm; outline: 0.3mm dashed rgba(255,0,0,.7); }
    .safe { position: absolute; inset: ${BLEED + 10}mm; outline: 0.3mm dotted rgba(0,160,0,.8); }
    h1 { position: absolute; left: ${BLEED + 10}mm; top: ${BLEED + 14}mm; font-size: 40pt; line-height: 1; }
    .cols { position: absolute; left: ${BLEED + 10}mm; right: ${BLEED + 10}mm; top: ${BLEED + 40}mm;
            columns: 3; column-gap: 5mm; font-size: 10pt; line-height: 1.4; }
    .folio { position: absolute; left: ${BLEED + 10}mm; bottom: ${BLEED + 6}mm; font-size: 7pt; }
  </style></head><body>
  ${page('linear-gradient(135deg,#0b1a3a,#7a1f3d)', '#fff', 'МУЖЧИНА ГОДА', text.repeat(12))}
  ${page('#fff', '#222', 'В цифрах', text.repeat(20))}
  ${page('#f3e6cf', '#3b2a1a', 'Тогда и сейчас', text.repeat(8))}
  ${page('#e30613', '#fff', 'Реклама', '<p style="font-size:14pt">Насыщенный красный — проверка перевода в CMYK.</p>')}
  </body></html>`;
}

async function renderPdf(htmlFile, outPdf) {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) {
    throw new Error('Нет playwright: npm i -D playwright && npx playwright install chromium');
  }
  const browser = await chromium.launch();
  try {
    // окно = ширина листа (216 мм ≈ 816 px), иначе Chromium ужимает полосы под ширину окна
    const page = await browser.newPage({ viewport: { width: 816, height: 1145 } });
    await page.goto('file:///' + path.resolve(htmlFile).replace(/\\/g, '/'), { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: `@page { size: ${SHEET_W}mm ${SHEET_H}mm; margin: 0; }
      html, body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }` });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.pdf({ path: outPdf, preferCSSPageSize: true, printBackground: true });
  } finally {
    await browser.close();
  }
}

/** CMYK: Ghostscript переводит цвет (фото при этом перепаковываются, файл тяжелее — только для пробы). */
function toCmyk(gs, inPdf, outPdf) {
  execFileSync(gs, [
    '-dBATCH', '-dNOPAUSE', '-dQUIET', '-dSAFER',
    '-sDEVICE=pdfwrite', '-dCompatibilityLevel=1.6',
    '-dPDFSETTINGS=/prepress', '-dEmbedAllFonts=true', '-dSubsetFonts=true',
    '-dAutoRotatePages=/None',
    '-sColorConversionStrategy=CMYK', '-sProcessColorModel=DeviceCMYK',
    '-o', outPdf, inPdf,
  ], { stdio: 'inherit' });
}

/**
 * TrimBox (обрез 210×297) и BleedBox (весь лист) на каждую полосу — через pdf-lib, без перепаковки.
 * Ghostscript для RGB не используем: он раздувал PDF с фото в 10 раз (5,6 → 59 МБ, 2026-12-05).
 */
async function setBoxes(inPdf, outPdf) {
  const { PDFDocument } = require('pdf-lib');
  const doc = await PDFDocument.load(fs.readFileSync(inPdf));
  const b = BLEED * MM;
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    page.setBleedBox(0, 0, width, height);
    page.setTrimBox(b, b, width - 2 * b, height - 2 * b);
  }
  fs.writeFileSync(outPdf, await doc.save({ useObjectStreams: false }));
}

async function main() {
  const argv = process.argv.slice(2);
  const cmyk = argv.includes('--cmyk');
  const test = argv.includes('--test');
  const pos = argv.filter((a) => !a.startsWith('--'));
  let input = pos[0], output = pos[1];
  if (test) { output = pos[0]; input = null; }
  if (!output || (!test && !input)) {
    console.error('Использование: node tools/magazine-pdf.js <полосы.html> <выход.pdf> [--cmyk]\n'
      + '               node tools/magazine-pdf.js --test <выход.pdf> [--cmyk]');
    process.exit(1);
  }

  if (test) {
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'magazine-test-'));
    input = path.join(tmp, 'test.html');
    fs.writeFileSync(input, testHtml());
    try { await buildPdf(input, output, { cmyk }); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  } else {
    await buildPdf(input, output, { cmyk });
  }
}

/** HTML с полосами 216×303 мм → печатный PDF (RGB или CMYK), TrimBox. Используется и из magazine-build.js. */
async function buildPdf(input, output, opts = {}) {
  const cmyk = !!opts.cmyk;
  const tmpDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'magazine-pdf-'));
  try {
    const raw = path.join(tmpDir, 'raw.pdf');
    await renderPdf(input, raw);

    let src = raw;
    if (cmyk) {
      const gs = findGhostscript();
      if (!gs) throw new Error('Для --cmyk нужен Ghostscript (C:/Program Files/gs)');
      src = path.join(tmpDir, 'cmyk.pdf');
      toCmyk(gs, raw, src);
    }
    await setBoxes(src, output);
    const kb = Math.round(fs.statSync(output).size / 1024);
    console.log(`Готово: ${output} (${kb} КБ, ${cmyk ? 'CMYK' : 'RGB'}, лист ${SHEET_W}×${SHEET_H} мм, обрез ${TRIM_W}×${TRIM_H})`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

module.exports = { buildPdf, renderPdf, findGhostscript, SHEET_W, SHEET_H, TRIM_W, TRIM_H, BLEED };

if (require.main === module) {
  main().catch((e) => { console.error(e.message || e); process.exit(1); });
}
