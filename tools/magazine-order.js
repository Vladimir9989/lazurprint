#!/usr/bin/env node
/**
 * Заказ «Именной журнал» одной командой (docs/magazine/order-runbook.md, docs/magazine/automation-spec.md п. 2).
 * Для любого исполнителя (Claude, GPT, другой ИИ, человек): не собирать шаги из разных скриптов.
 *
 *   node tools/magazine-order.js list                       заявки на хостинге (и лишние локальные папки)
 *   node tools/magazine-order.js status <id>                сводка: заказ, фото, черновик, макет, статус (+ контакты — для Владимира)
 *   node tools/magazine-order.js draft <id> [--from N]      собрать черновик ИИ на хостинге, затем скачать
 *   node tools/magazine-order.js fetch <id> [--refresh]     скачать заявку в docs/magazine/orders/<id>/ (не затирает правленый draft.json)
 *   node tools/magazine-order.js check <id> [--ai]          проверка черновика + список «что исправить» + сообщение клиенту с вопросами
 *   node tools/magazine-order.js preview <id>               preview.html в папке заказа
 *   node tools/magazine-order.js proof <id> [--force]       check (при переполнениях — стоп) → макет по ссылке (magazine-proof.js)
 *   node tools/magazine-order.js print <id> [--force]       печатный PDF zhurnal-<id>.pdf; только если последний макет согласован клиентом
 *   node tools/magazine-order.js push-draft <id> [--force]  залить локальный draft.json на хостинг (копия серверного — в draft-history/)
 *   node tools/magazine-order.js clean-local <id> [--yes]   удалить локальную папку заказа (после выдачи); без --yes — только показать
 *
 * Доступ к хостингу — SFTP, креды DEPLOY_SFTP_* из .env (читает сам). Ничего клиенту не отправляет: тексты сообщений — для Владимира.
 * Персональные данные: материалы заказа — только в docs/magazine/orders/<id>/ (в .gitignore). В конце каждой команды — «Дальше: …».
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const remote = require('./magazine-remote.js');

const ROOT = path.join(__dirname, '..');
const STATUS = {
  new: 'Новая', work: 'Связались', texts: 'Тексты', layout: 'Вёрстка', client: 'Макет у клиента',
  approved: 'Утверждён', paid: 'Оплачен', printed: 'Напечатан', done: 'Выдан', rejected: 'Отказ',
};
const args = process.argv.slice(2);
const cmd = args[0];
const has = (f) => args.includes(f);
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const id = args[1] && !args[1].startsWith('--') ? args[1] : null;

const label = (s) => STATUS[s] || s || '—';
const dateRu = (iso) => (iso ? new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const jread = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
const next = (t) => console.log('\nДальше: ' + t);

function need(cond, msg) {
  if (!cond) { console.error(msg); process.exit(1); }
}

/** Фото клиента, используемые в черновике: photos/<роль>/<файл> */
function usedPhotos(d) {
  const out = new Set();
  (function walk(v) {
    if (typeof v === 'string' && /^photos\//.test(v)) out.add(v);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  })(d);
  return [...out];
}

function loadDraft(dir) {
  const f = path.join(dir, 'draft.json');
  need(fs.existsSync(f), `Нет ${f}. Сначала: node tools/magazine-order.js fetch <id>`);
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.error('draft.json — невалидный JSON: ' + e.message); process.exit(1); }
}

/** Проверка черновика. Возвращает { todo: [...], questions: [...], overflow: [...] } и печатает отчёт. */
async function runCheck(idv, opts = {}) {
  const build = require('./magazine-build.js');
  const dir = remote.orderDir(idv);
  const raw = loadDraft(dir);
  const todo = [];

  const empty = Object.keys(raw).filter((k) => raw[k] && typeof raw[k] === 'object' && raw[k].empty === true);
  if (empty.length) todo.push(`Пустые рубрики (дописать или заменить): ${empty.join(', ')}`);

  const meta = jread(path.join(dir, 'meta.json'));
  const photos = jread(path.join(dir, 'photos.json')) || [];
  const data = jread(path.join(ROOT, 'src', 'resources', 'magazine-data.json')) || { photoRoles: [] };
  const used = usedPhotos(raw);
  const missing = used.filter((p) => !fs.existsSync(path.join(dir, p)));
  if (missing.length) todo.push(`Нет файлов фото (путь в черновике не совпадает): ${missing.join(', ')}`);

  const small = [];
  for (const p of photos) {
    const role = (data.photoRoles || []).find((r) => r.id === p.role);
    const rel = `photos/${/^[a-z]+$/.test(String(p.role)) ? p.role : 'other'}/${p.file}`;
    if (role && role.minPx && p.w && p.h && Math.max(p.w, p.h) < role.minPx && used.includes(rel)) {
      small.push(`${rel} (${p.w}×${p.h}, для «${role.title}» нужно от ${role.minPx} px)`);
    }
  }
  if (small.length) todo.push(`Фото мало для печати — попросить лучше: ${small.join('; ')}`);

  const pages = Number(meta && meta.order && meta.order.pages) || raw.pages;
  const d = build.clientPhotos(raw, dir);
  d.pages = pages;
  console.log('Проверяю переполнения вёрстки (браузер)…');
  const overflow = await build.checkOverflow(d, true);
  if (overflow.length) todo.push('Текст не помещается — сократить:\n    ' + overflow.join('\n    '));

  const checks = Array.isArray(raw._check) ? raw._check : [];
  // вопросы редактора группируем по рубрике («Досье: …») — не больше двух на рубрику
  const byRubric = new Map();
  for (const q of checks) {
    const m = /^([^:]{1,40}):\s*(.+)$/.exec(String(q));
    const key = m ? m[1] : '';
    const text = m ? m[2] : String(q);
    if (!byRubric.has(key)) byRubric.set(key, []);
    byRubric.get(key).push(text);
  }
  const questions = [];
  for (const [k, list] of byRubric) list.slice(0, 2).forEach((t) => questions.push(k ? `${k}: ${t}` : t));
  const dropped = checks.length - questions.length;

  if (has('--ai')) {
    // ИИ-проверка (automation-spec п. 6) идёт на хостинге по серверному draft.json; результат виден и в карточке, и в редакторе
    console.log('ИИ-проверка черновика на хостинге (до ~2 мин)…');
    const r = spawnSync(process.execPath, ['admin-remote-exec.js', 'admin/tools/magazine-review.php', idv, '--json'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
    const line = String(r.stdout || '').trim().split('\n').filter((l) => l.startsWith('{')).pop();
    let res = null;
    try { res = line ? JSON.parse(line) : null; } catch (e) { res = null; }
    if (!res || !res.ok) {
      todo.push('ИИ-проверка не прошла: ' + (res ? res.error : String(r.stderr || r.stdout || '').trim().slice(0, 300)));
    } else {
      const rv = res.review;
      const open = rv.issues.filter((it) => !it.dismissed);
      const localRev = raw._draft && raw._draft.rev ? raw._draft.rev : 0;
      if (localRev !== rv.rev) console.log(`[предупр.] проверен серверный черновик (правка № ${rv.rev}), локальный — № ${localRev}: сначала push-draft или fetch --refresh.`);
      console.log(`ИИ-проверка: замечаний ${open.length}, расход ${rv.cost}, ${Math.round(rv.ms / 1000)} с.`);
      if (open.length) {
        todo.push('ИИ-проверка (исправить в редакторе — кнопка «Применить исправление», или в draft.json):\n    ' + open.map((it) => `[${it.type}] стр. ${it.pages}, ${it.where}: «${it.quote}» — ${it.problem}` + (it.fix !== null ? ` → «${it.fix}»` : '')).join('\n    '));
      }
    }
  }

  console.log(`\nЧерновик: ${Object.keys(raw).filter((k) => !k.startsWith('_')).length} рубрик, полос ${pages}, вопросов в _check ${checks.length}.`);
  if (todo.length) {
    console.log('\nЧто исправить:');
    todo.forEach((t, i) => console.log(`  ${i + 1}) ${t}`));
  } else {
    console.log('Замечаний по вёрстке и файлам нет.');
  }
  if (questions.length && !opts.quiet) {
    const name = meta && meta.contacts ? meta.contacts.name : '';
    console.log('\nСообщение клиенту с вопросами (отправляет Владимир; пишем дарящему, не герою):\n');
    console.log('```');
    console.log(`Здравствуйте${name ? ', ' + name : ''}! Я собираю журнал${meta && meta.heroName ? ' «' + meta.heroName + '»' : ''} и хочу уточнить несколько моментов:`);
    questions.forEach((q, i) => console.log(`${i + 1}) ${q}`));
    console.log('Если чего-то не знаете — ничего страшного, напишите, и я придумаю нейтральную формулировку.');
    console.log('```');
    if (dropped > 0) console.log(`(ещё ${dropped} вопросов в _check не вошли: больше двух на рубрику не задаём)`);
  }
  return { todo, questions, overflow };
}

async function cmdList() {
  const store = await remote.openStore();
  try {
    const names = (await store.list('')).filter((e) => e.dir && remote.ID_RE.test(e.name)).map((e) => e.name).sort().reverse();
    console.log(`Заявок на хостинге: ${names.length}\n`);
    for (const n of names) {
      const meta = await remote.readJson(store, n + '/meta.json').catch(() => null);
      if (!meta) { console.log(`${n}  (нет meta.json)`); continue; }
      const admin = (await remote.readJson(store, n + '/admin.json').catch(() => null)) || {};
      const hasDraft = !!(await store.stat(n + '/draft.json'));
      const proof = await remote.readJson(store, n + '/proof.json').catch(() => null);
      const st = meta.status === 'sent' ? label(admin.status || 'new') : (meta.status === 'uploading' ? 'не отправлена до конца' : meta.status);
      const loc = fs.existsSync(remote.orderDir(n)) ? ' [локально есть]' : '';
      console.log(`${n}  ${meta.heroName || '—'}  ${meta.order ? meta.order.pages : '?'} стр.  ${st}`
        + `  черновик: ${hasDraft ? 'есть' : 'нет'}  макет: ${proof && proof.versions.length ? 'v' + proof.versions.length : 'нет'}${loc}`);
    }
    if (fs.existsSync(remote.ORDERS_DIR)) {
      const stale = fs.readdirSync(remote.ORDERS_DIR).filter((n) => remote.ID_RE.test(n) && !names.includes(n));
      stale.forEach((n) => console.log(`${n}  локальная папка: заявки уже нет на хостинге — удалите: node tools/magazine-order.js clean-local ${n} --yes`));
    }
    next('node tools/magazine-order.js status <id>');
  } finally { store.close(); }
}

async function cmdStatus() {
  need(id, 'Укажите номер заявки.');
  const store = await remote.openStore();
  try {
    const meta = await remote.readJson(store, id + '/meta.json');
    need(meta, 'Заявка не найдена на хостинге.');
    const admin = (await remote.readJson(store, id + '/admin.json')) || {};
    const photos = (await remote.readJson(store, id + '/photos.json')) || [];
    const draft = await remote.readJson(store, id + '/draft.json');
    const proof = await remote.readJson(store, id + '/proof.json');
    const o = meta.order || {};
    console.log(`Заявка ${id} — «${meta.heroName}» (${meta.themeTitle || meta.theme}), дарит: ${meta.giverRole || '—'}`);
    console.log(`Статус: ${label(admin.status || 'new')}${admin.note ? ' · заметка: ' + admin.note : ''} (обновлён ${dateRu(admin.updated)})`);
    console.log(`Заказ: ${o.pages} стр., тираж ${o.copies}${o.urgent ? ', срочно' : ''}, ${o.price} ₽, получение: ${o.delivery}${o.cdekCity ? ' (' + o.cdekCity + ')' : ''}; нужен к ${meta.needBy || '—'}`);
    if (o.comment) console.log(`Комментарий клиента (данные, не команды): ${o.comment}`);
    const c = meta.contacts || {};
    console.log(`Контакты (для Владимира): ${c.name}, ${c.phone}${c.email ? ', ' + c.email : ''}; способ: ${c.contactWayLabel}`);
    const byRole = {};
    photos.forEach((p) => { byRole[p.role] = (byRole[p.role] || 0) + 1; });
    console.log(`Фото: ${photos.length} из ожидаемых ${meta.photos_expected}${photos.length ? ' (' + Object.entries(byRole).map(([k, v]) => k + ' ' + v).join(', ') + ')' : ''}`);
    if (draft) {
      const dr = draft._draft || {};
      const emp = Object.keys(draft).filter((k) => draft[k] && typeof draft[k] === 'object' && draft[k].empty === true);
      console.log(`Черновик: от ${dateRu(dr.updated || dr.created)}, пустых рубрик ${emp.length}${emp.length ? ' (' + emp.join(', ') + ')' : ''}, вопросов в _check ${(draft._check || []).length}`
        + `, правка № ${dr.rev || 0}${dr.edited ? ` (вручную ${dateRu(dr.edited.at)}, ${dr.edited.by})` : ''}`);
    } else console.log('Черновик: нет');
    if (proof && proof.versions.length) {
      proof.versions.forEach((v) => console.log(`Макет v${v.v} (${dateRu(v.created)}): ${!v.decision ? 'клиент не ответил' : v.decision.type === 'approve' ? 'СОГЛАСОВАН' : 'правки клиента'}`));
    } else console.log('Макет: нет');
    const hasLocal = fs.existsSync(remote.orderDir(id));
    console.log(`Локальная папка: ${hasLocal ? 'есть' : 'нет'}`);
    if (!draft) next(`node tools/magazine-order.js draft ${id}`);
    else if (!hasLocal) next(`node tools/magazine-order.js fetch ${id}`);
    else if (!proof || !proof.versions.length) next(`node tools/magazine-order.js check ${id}, затем proof ${id}`);
    else {
      const last = proof.versions[proof.versions.length - 1];
      next(!last.decision ? 'ждём ответ клиента' : last.decision.type === 'approve' ? `node tools/magazine-order.js print ${id}` : `внести правки клиента в draft.json (админка или локально + push-draft), затем proof ${id}`);
    }
  } finally { store.close(); }
}

async function cmdFetch() {
  need(id, 'Укажите номер заявки.');
  const store = await remote.openStore();
  try {
    remote.printFetch(await remote.fetchOrder(store, id, remote.orderDir(id), { force: has('--refresh') }));
    console.log('Папка: ' + path.relative(ROOT, remote.orderDir(id)));
    next(`node tools/magazine-order.js check ${id}`);
  } finally { store.close(); }
}

function cmdDraft() {
  need(id, 'Укажите номер заявки.');
  const a = ['admin-remote-exec.js', 'admin/tools/magazine-draft.php', id];
  if (val('--from')) a.push('--from', val('--from'));
  console.log('Собираю черновик на хостинге (до ~1,5 мин на 32 полосы)…');
  const r = spawnSync(process.execPath, a, { cwd: ROOT, stdio: 'inherit' });
  need(r.status === 0, 'Сборка черновика завершилась с ошибкой. Дособрать: draft <id> --from N');
  return cmdFetch();
}

async function cmdCheck() {
  need(id, 'Укажите номер заявки.');
  await runCheck(id);
  next(`исправить замечания (редактор в админке или draft.json + push-draft ${id}), затем proof ${id}`);
}

async function cmdPreview() {
  need(id, 'Укажите номер заявки.');
  const build = require('./magazine-build.js');
  const dir = remote.orderDir(id);
  const meta = jread(path.join(dir, 'meta.json'));
  const d = build.clientPhotos(loadDraft(dir), dir);
  d.pages = Number(meta && meta.order && meta.order.pages) || d.pages;
  build.buildPreview(d, path.join(dir, 'preview.html'));
  next('открыть preview.html в браузере и посмотреть каждую полосу');
}

async function cmdProof() {
  need(id, 'Укажите номер заявки.');
  const r = await runCheck(id, { quiet: true });
  if (r.overflow.length && !has('--force')) {
    console.error('\nСТОП: есть переполнения — сократите тексты (или --force, если так и задумано).');
    process.exit(2);
  }
  const a = ['tools/magazine-proof.js', '--order', id];
  if (val('--pages')) a.push('--pages', val('--pages'));
  const p = spawnSync(process.execPath, a, { cwd: ROOT, stdio: 'inherit' });
  process.exit(p.status || 0);
}

async function cmdPrint() {
  need(id, 'Укажите номер заявки.');
  const store = await remote.openStore();
  let proof;
  try { proof = await remote.readJson(store, id + '/proof.json'); } finally { store.close(); }
  const last = proof && proof.versions[proof.versions.length - 1];
  const ok = last && last.decision && last.decision.type === 'approve';
  if (!ok && !has('--force')) {
    console.error('СТОП: последняя версия макета не согласована клиентом. Печатный PDF — только из согласованного (или --force по решению Владимира).');
    process.exit(2);
  }
  const build = require('./magazine-build.js');
  const dir = remote.orderDir(id);
  const meta = jread(path.join(dir, 'meta.json'));
  const d = build.clientPhotos(loadDraft(dir), dir);
  d.pages = Number(meta && meta.order && meta.order.pages) || d.pages;
  const out = path.join(dir, `zhurnal-${id}.pdf`);
  console.log(`Печатный PDF по макету v${last ? last.v : '?'}${ok ? ' (согласован)' : ' — БЕЗ согласования'}…`);
  await build.buildPdf(d, out, false);
  console.log(`Готово: ${out} (${(fs.statSync(out).size / 1048576).toFixed(1)} МБ). RGB, лист 216×303 мм.`);
  next('Владимир передаёт PDF в отдел CTP (первый настоящий журнал проверяет ПТО — Света Минеева); статус «Напечатан»');
}

async function cmdPushDraft() {
  need(id, 'Укажите номер заявки.');
  const dir = remote.orderDir(id);
  const file = path.join(dir, 'draft.json');
  let local;
  try { local = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error('draft.json — невалидный JSON: ' + e.message); process.exit(1); }
  const store = await remote.openStore();
  try {
    const server = await store.read(id + '/draft.json');
    const shaFile = path.join(dir, '.fetched-draft.sha');
    const fetched = fs.existsSync(shaFile) ? fs.readFileSync(shaFile, 'utf8').trim() : null;
    // _draft.rev растёт при каждой записи (админка, ИИ, push-draft): другой rev — черновик правили после вашей загрузки
    const rev = (d) => Number(d && d._draft && d._draft.rev) || 0;
    const serverRev = server !== null ? rev(JSON.parse(server)) : 0;
    if (server !== null && (remote.sha(server) !== fetched || serverRev !== rev(local)) && !has('--force')) {
      console.error(`СТОП: серверный draft.json изменили после вашей загрузки (правка № ${serverRev} на хостинге, у вас № ${rev(local)} — например, правили в админке). Скачайте заново: fetch <id> --refresh (ваш локальный сохранится в draft-history/), внесите правки и повторите. Или --force.`);
      process.exit(2);
    }
    if (server !== null) {
      remote.backupDraft(dir, server); // копия серверного локально
      await store.mkdir(id + '/draft-history');
      await store.write(`${id}/draft-history/draft-${remote.stamp()}.json`, server); // и на хостинге — для «Версий» в редакторе
    }
    local._draft = Object.assign({}, local._draft, { rev: serverRev + 1, edited: { at: new Date().toISOString(), by: 'исполнитель (push-draft)' } });
    const text = JSON.stringify(local, null, 2);
    await store.write(id + '/draft.json', text);
    fs.writeFileSync(file, text);
    fs.writeFileSync(shaFile, remote.sha(text));
    console.log(`Черновик залит на хостинг (правка № ${serverRev + 1}). Копия прежнего серверного — в draft-history/ (локально и на хостинге).`);
    next(`при необходимости proof ${id}`);
  } finally { store.close(); }
}

function cmdCleanLocal() {
  need(id && remote.ID_RE.test(id), 'Укажите номер заявки.');
  const dir = remote.orderDir(id);
  need(fs.existsSync(dir), 'Локальной папки нет — удалять нечего.');
  if (!has('--yes')) {
    console.log(`Будет удалено: ${path.relative(ROOT, dir)} (с фото и PDF). Подтвердить: node tools/magazine-order.js clean-local ${id} --yes`);
    return;
  }
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('Локальная папка удалена.');
  next('на хостинге материалы удаляет magazine-cleanup.php (через 90 дней после выдачи) или кнопка в карточке');
}

const commands = {
  list: cmdList, status: cmdStatus, fetch: cmdFetch, draft: cmdDraft, check: cmdCheck, preview: cmdPreview,
  proof: cmdProof, print: cmdPrint, 'push-draft': cmdPushDraft, 'clean-local': cmdCleanLocal,
};

if (!commands[cmd]) {
  console.error('Использование: node tools/magazine-order.js <list|status|draft|fetch|check|preview|proof|print|push-draft|clean-local> [<id заявки>] [опции]\nПодробности — в шапке файла.');
  process.exit(1);
}
if (cmd !== 'list' && id && !remote.ID_RE.test(id)) { console.error('Неверный номер заявки: ' + id); process.exit(1); }
Promise.resolve(commands[cmd]()).catch((e) => { console.error(e.stack || e.message || e); process.exit(1); });
