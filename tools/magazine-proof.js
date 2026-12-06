#!/usr/bin/env node
/**
 * «Макет по ссылке» для заявки «Именной журнал» (docs/magazine-spec.md, раздел 5, п. 5).
 *
 *   node tools/magazine-proof.js --order <id заявки> [--refresh] [--pages 16|24|32]   — ГЛАВНЫЙ ВАРИАНТ: черновик и фото сам забирает с хостинга
 *   node tools/magazine-proof.js <draft.json> --order <id заявки> [--pages 16|24|32]   — свой draft.json (например, из ZIP)
 *   node tools/magazine-proof.js <draft.json> --order <id> --dir <локальная папка заявок>   — без хостинга (проверка)
 *
 * Что делает:
 *  0. без пути к draft.json — скачивает заявку в docs/magazine/orders/<id>/ (tools/magazine-remote.js; локально правленый
 *     draft.json не затирает, --refresh — заменить серверным);
 *  1. читает с хостинга meta.json заявки (имя заказчика, объём) и proof.json (прошлые версии макета);
 *  2. рисует полосы/развороты в JPEG без вылетов, уменьшенные, с водяным знаком «МАКЕТ · заказ … · имя»
 *     (tools/magazine-build.js, buildProof);
 *  3. заливает их в <папка заявки>/proof/v<N>/ и дописывает версию в proof.json (ключ ссылки создаётся один раз);
 *  4. если статус в админке не дальше «Вёрстки» — ставит «Макет у клиента»;
 *  5. печатает ссылку imennoy-zhurnal-maket.html#<id>.<ключ> и текст сообщения заказчику.
 * Клиент отвечает на странице (magazine.php, proof_answer) — письмо Владимиру, ответ виден в админке.
 * Хостинг — SFTP с кредами DEPLOY_SFTP_* из .env (как deploy.js и admin-remote-exec.js).
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const build = require('./magazine-build.js');
const remote = require('./magazine-remote.js');

const SITE = 'https://lazurprint.ru';

function arg(k) {
  const i = process.argv.indexOf(k);
  return i >= 0 ? process.argv[i + 1] : null;
}

async function main() {
  const flagsWithValue = ['--order', '--pages', '--dir'];
  const dataArg = process.argv.slice(2).find((a, i, all) => a.endsWith('.json') && !flagsWithValue.includes(all[i - 1]));
  const id = arg('--order');
  if (!id || !remote.ID_RE.test(id)) {
    console.error('Использование: node tools/magazine-proof.js --order <id заявки> [--refresh] [--pages 16|24|32]\n'
      + '               node tools/magazine-proof.js <draft.json> --order <id заявки> [--pages 16|24|32] [--dir <локальная папка заявок>]');
    process.exit(1);
  }
  const store = await remote.openStore(arg('--dir'));
  try {
    let dataFile = dataArg;
    if (!dataFile) {
      const dir = remote.orderDir(id);
      remote.printFetch(await remote.fetchOrder(store, id, dir, { force: process.argv.includes('--refresh') }));
      dataFile = path.join(dir, 'draft.json');
      if (!fs.existsSync(dataFile)) throw new Error('нет черновика: соберите его в админке или `node tools/magazine-order.js draft ' + id + '`');
    }
    const metaText = await store.read(id + '/meta.json');
    if (!metaText) throw new Error(`заявка ${id} не найдена в ${store.base}`);
    const meta = JSON.parse(metaText);
    const proofText = await store.read(id + '/proof.json');
    const proof = proofText ? JSON.parse(proofText) : { key: crypto.randomBytes(16).toString('hex'), versions: [] };
    const last = proof.versions[proof.versions.length - 1];
    if (last && !last.decision) {
      console.warn(`[предупр.] на версию ${last.v} клиент ещё не ответил — новая версия её заменит в просмотре`);
    }
    if (last && last.decision && last.decision.type === 'approve') {
      console.warn(`[предупр.] версия ${last.v} уже согласована клиентом — выкладываю новую по вашему решению`);
    }
    const v = proof.versions.length + 1;

    const d = build.clientPhotos(JSON.parse(fs.readFileSync(dataFile, 'utf8')), path.dirname(path.resolve(dataFile)));
    d.pages = Number(arg('--pages')) || d.pages || meta.order.pages;
    build.emptyWarn(d);
    const mark = `МАКЕТ · заказ ${id.slice(0, 15)} · ${meta.contacts.name} · lazurprint.ru`;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mz-proof-'));
    try {
      console.log(`Рисую макет v${v} на ${d.pages} полос…`);
      const pages = await build.buildProof(d, tmp, mark);
      const rel = `${id}/proof/v${v}`;
      await store.mkdir(rel);
      for (const p of pages) await store.put(path.join(tmp, p.file), `${rel}/${p.file}`);
      proof.versions.push({ v, created: new Date().toISOString(), pages, decision: null });
      await store.write(id + '/proof.json', JSON.stringify(proof, null, 2));
      console.log(`Залито: ${rel} — ${pages.length} картинок`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }

    // статус «Макет у клиента», если заказ ещё не дальше; заметку не трогаем
    const adminText = await store.read(id + '/admin.json');
    const admin = adminText ? JSON.parse(adminText) : { status: 'new', note: '' };
    if (['new', 'work', 'texts', 'layout'].includes(admin.status || 'new')) {
      Object.assign(admin, { status: 'client', updated: new Date().toISOString(), by: 'magazine-proof.js' });
      await store.write(id + '/admin.json', JSON.stringify(admin, null, 2));
      console.log('Статус в админке: «Макет у клиента»');
    }

    const link = `${SITE}/imennoy-zhurnal-maket.html#${id}.${proof.key}`;
    const round = proof.versions.filter((x) => x.decision && x.decision.type === 'changes').length;
    console.log(`\nСсылка на макет (версия ${v}):\n${link}\n`);
    console.log('Сообщение заказчику (способ связи: ' + meta.contacts.contactWayLabel + '):\n');
    console.log('```');
    console.log(`Здравствуйте, ${meta.contacts.name}! ${v === 1 ? 'Макет журнала' : `Исправленный макет журнала (версия ${v})`} «${meta.heroName}» готов, посмотрите, пожалуйста:`);
    console.log(link);
    console.log(`На странице можно оставить правки к любой странице или согласовать макет.${round >= 2 ? '' : ' Два круга правок входят в цену.'}`);
    console.log('```');
  } finally {
    store.close();
  }
}

main().catch((e) => { console.error(e.stack || e); process.exit(1); });
