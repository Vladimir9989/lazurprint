// Проверка src/resources/magazine-data.json (именной журнал, ТЗ docs/magazine-spec.md).
// Запуск: node tools/magazine-check.js — после любой правки вопросов, рубрик или карты полос.
// Проверяет: вопросы рубрик существуют и ссылаются обратно; у каждого вопроса есть примеры
// для всех типов героев (или общий "any"); замены тем существуют; полосы карт идут подряд.
'use strict';
const path = require('path');
const d = require(path.join(__dirname, '..', 'src', 'resources', 'magazine-data.json'));

const err = [];
const Q = d.questions;
const R = [...d.rubrics, ...d.swapRubrics];
const rubricIds = new Set(R.map((r) => r.id));
const profiles = d.profiles.map((p) => p.id);
const used = new Set();

for (const r of R) {
  for (const q of r.questions) {
    if (!Q[q]) err.push(`нет вопроса ${q} в рубрике ${r.id}`);
    else if (Q[q].rubric !== r.id) err.push(`${q}: rubric ${Q[q].rubric} ≠ ${r.id}`);
    used.add(q);
  }
}
const replaced = new Set();
for (const t of d.themes) {
  for (const [k, v] of Object.entries(t.replace || {})) {
    if (!Q[k]) err.push(`тема ${t.id}: заменяемый ${k} не найден`);
    v.forEach((x) => { if (!Q[x]) err.push(`тема ${t.id}: замена ${x} не найдена`); replaced.add(x); });
  }
}
for (const [id, q] of Object.entries(Q)) {
  if (!rubricIds.has(q.rubric)) err.push(`${id}: нет рубрики ${q.rubric}`);
  if (!used.has(id) && !replaced.has(id)) err.push(`${id}: не входит ни в одну рубрику или замену`);
  const ex = q.examples || {};
  const missing = profiles.filter((p) => !ex[p]);
  if (!ex.any && missing.length) err.push(`${id}: нет примеров для ${missing.join(', ')}`);
}
for (const [n, map] of Object.entries(d.pageMaps)) {
  const pages = map.flatMap((x) => x.pages);
  if (pages.length !== Number(n) || pages.some((p, i) => p !== i + 1)) err.push(`карта ${n}: полосы не подряд`);
  map.forEach((x) => { if (!rubricIds.has(x.rubric) && !d.serviceRubrics[x.rubric]) err.push(`карта ${n}: неизвестная рубрика ${x.rubric}`); });
}

const quick = Object.entries(Q).filter(([id, q]) => q.quick && id.startsWith('m')).map(([id]) => id);
console.log(`вопросов: ${Object.keys(Q).length}, быстрый режим: ${quick.length}, рубрик: ${d.rubrics.length} + сменных ${d.swapRubrics.length}`);
if (err.length) { console.log('ОШИБКИ:\n' + err.join('\n')); process.exit(1); }
console.log('ошибок нет');
