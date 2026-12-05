#!/usr/bin/env node
/**
 * «Макет по ссылке» для заявки «Именной журнал» (docs/magazine-spec.md, раздел 5, п. 5).
 *
 *   node tools/magazine-proof.js <папка-zip>/draft.json --order <id заявки> [--pages 16|24|32]
 *   node tools/magazine-proof.js <draft.json> --order <id> --dir <локальная папка заявок>   — без хостинга (проверка)
 *
 * Что делает:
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

const REMOTE_BASE = '/home/c112136/lazurprint.ru/magazine';
const SITE = 'https://lazurprint.ru';

function arg(k) {
  const i = process.argv.indexOf(k);
  return i >= 0 ? process.argv[i + 1] : null;
}

/** Файловые операции: локальная папка или SFTP — одинаковый интерфейс */
function localStore(base) {
  return {
    base,
    read: async (p) => (fs.existsSync(path.join(base, p)) ? fs.readFileSync(path.join(base, p), 'utf8') : null),
    write: async (p, text) => fs.writeFileSync(path.join(base, p), text),
    mkdir: async (p) => fs.mkdirSync(path.join(base, p), { recursive: true }),
    put: async (local, p) => fs.copyFileSync(local, path.join(base, p)),
    close: () => {},
  };
}

function sftpStore() {
  require('dotenv').config({ quiet: true, path: path.join(__dirname, '..', '.env') });
  const { Client } = require('ssh2');
  return new Promise((resolve, reject) => {
    const c = new Client();
    c.on('ready', () => c.sftp((err, sftp) => {
      if (err) { reject(err); return; }
      const full = (p) => REMOTE_BASE + '/' + p;
      const pr = (fn) => new Promise((res, rej) => fn((e, v) => (e ? rej(e) : res(v))));
      resolve({
        base: REMOTE_BASE,
        read: (p) => pr((cb) => sftp.readFile(full(p), 'utf8', cb)).catch((e) => (e.code === 2 ? null : Promise.reject(e))),
        write: (p, text) => pr((cb) => sftp.writeFile(full(p), text, cb)),
        mkdir: async (p) => {
          let cur = REMOTE_BASE;
          for (const part of p.split('/')) {
            cur += '/' + part;
            await pr((cb) => sftp.mkdir(cur, cb)).catch(() => null); // уже есть — не ошибка
          }
        },
        put: (local, p) => pr((cb) => sftp.fastPut(local, full(p), cb)),
        close: () => c.end(),
      });
    })).on('error', reject).connect({
      host: process.env.DEPLOY_SFTP_HOST,
      port: Number(process.env.DEPLOY_SFTP_PORT || 22),
      username: process.env.DEPLOY_SFTP_USER,
      password: process.env.DEPLOY_SFTP_PASSWORD,
      readyTimeout: 15000,
    });
  });
}

async function main() {
  const dataFile = process.argv.slice(2).find((a, i, all) => a.endsWith('.json') && !['--order', '--pages', '--dir'].includes(all[i - 1]));
  const id = arg('--order');
  if (!dataFile || !id || !/^\d{8}-\d{6}-[a-f0-9]{6}$/.test(id)) {
    console.error('Использование: node tools/magazine-proof.js <draft.json> --order <id заявки> [--pages 16|24|32] [--dir <локальная папка заявок>]');
    process.exit(1);
  }
  const store = arg('--dir') ? localStore(path.resolve(arg('--dir'))) : await sftpStore();
  try {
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
