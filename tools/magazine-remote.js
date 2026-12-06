/**
 * Общий модуль для инструментов именного журнала: доступ к папкам заявок на хостинге (SFTP) или в локальной папке.
 * Используют tools/magazine-proof.js и tools/magazine-order.js. Креды DEPLOY_SFTP_* — из .env (читает сам, не печатает).
 *
 *   const { openStore, fetchOrder, readJson, writeJson } = require('./magazine-remote.js');
 *   const store = await openStore();            // хостинг; openStore(dir) — локальная папка заявок (проверка)
 *   await fetchOrder(store, id, 'docs/magazine/orders/' + id, { force: false });
 *   store.close();
 *
 * Интерфейс store: read(p) → текст|null, write(p, text), mkdir(p), put(локальный, p), get(p, локальный),
 *   list(p) → [{name, size, dir}], stat(p) → {size}|null, remove(p), rmdir(p), close().
 * Пути p — относительно папки заявок (<id>/draft.json).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const REMOTE_BASE = '/home/c112136/lazurprint.ru/magazine';
const ROOT = path.join(__dirname, '..');
const ORDERS_DIR = path.join(ROOT, 'docs', 'magazine', 'orders');

const ID_RE = /^\d{8}-\d{6}-[a-f0-9]{6}$/;

function localStore(base) {
  const full = (p) => path.join(base, p);
  return {
    base,
    read: async (p) => (fs.existsSync(full(p)) ? fs.readFileSync(full(p), 'utf8') : null),
    write: async (p, text) => fs.writeFileSync(full(p), text),
    mkdir: async (p) => fs.mkdirSync(full(p), { recursive: true }),
    put: async (local, p) => fs.copyFileSync(local, full(p)),
    get: async (p, local) => fs.copyFileSync(full(p), local),
    list: async (p) => (fs.existsSync(full(p))
      ? fs.readdirSync(full(p), { withFileTypes: true }).map((e) => ({ name: e.name, dir: e.isDirectory(), size: e.isDirectory() ? 0 : fs.statSync(path.join(full(p), e.name)).size }))
      : []),
    stat: async (p) => (fs.existsSync(full(p)) ? { size: fs.statSync(full(p)).size } : null),
    remove: async (p) => fs.unlinkSync(full(p)),
    rmdir: async (p) => fs.rmdirSync(full(p)),
    close: () => {},
  };
}

function sftpStore() {
  require('dotenv').config({ quiet: true, path: path.join(ROOT, '.env') });
  const { Client } = require('ssh2');
  return new Promise((resolve, reject) => {
    const c = new Client();
    c.on('ready', () => c.sftp((err, sftp) => {
      if (err) { reject(err); return; }
      const full = (p) => (p ? REMOTE_BASE + '/' + p : REMOTE_BASE);
      const pr = (fn) => new Promise((res, rej) => fn((e, v) => (e ? rej(e) : res(v))));
      const missing = (e) => (e && e.code === 2 ? null : Promise.reject(e));
      resolve({
        base: REMOTE_BASE,
        read: (p) => pr((cb) => sftp.readFile(full(p), 'utf8', cb)).catch(missing),
        write: (p, text) => pr((cb) => sftp.writeFile(full(p), text, cb)),
        mkdir: async (p) => {
          let cur = REMOTE_BASE;
          for (const part of p.split('/')) {
            cur += '/' + part;
            await pr((cb) => sftp.mkdir(cur, cb)).catch(() => null); // уже есть — не ошибка
          }
        },
        put: (local, p) => pr((cb) => sftp.fastPut(local, full(p), cb)),
        get: (p, local) => pr((cb) => sftp.fastGet(full(p), local, cb)),
        list: (p) => pr((cb) => sftp.readdir(full(p), cb)).then(
          (l) => l.map((e) => ({ name: e.filename, dir: e.longname[0] === 'd', size: e.attrs.size })),
          (e) => (e && e.code === 2 ? [] : Promise.reject(e)),
        ),
        stat: (p) => pr((cb) => sftp.stat(full(p), cb)).then((s) => ({ size: s.size }), missing),
        remove: (p) => pr((cb) => sftp.unlink(full(p), cb)),
        rmdir: (p) => pr((cb) => sftp.rmdir(full(p), cb)),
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

/** Хостинг (SFTP) или, если указана папка, локальная копия структуры заявок. */
function openStore(localDir) {
  return localDir ? Promise.resolve(localStore(path.resolve(localDir))) : sftpStore();
}

async function readJson(store, p) {
  const t = await store.read(p);
  return t ? JSON.parse(t) : null;
}

async function writeJson(store, p, data) {
  await store.write(p, JSON.stringify(data, null, 2));
}

const sha = (text) => crypto.createHash('sha1').update(text).digest('hex');
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

/** Локальная папка заявки */
function orderDir(id) {
  return path.join(ORDERS_DIR, id);
}

/** Копия файла в draft-history/ рядом (хранить последние 20). Возвращает путь копии. */
function backupDraft(dir, text) {
  const hist = path.join(dir, 'draft-history');
  fs.mkdirSync(hist, { recursive: true });
  const file = path.join(hist, `draft-${stamp()}.json`);
  fs.writeFileSync(file, text);
  const all = fs.readdirSync(hist).filter((n) => /^draft-.*\.json$/.test(n)).sort();
  all.slice(0, Math.max(0, all.length - 20)).forEach((n) => fs.unlinkSync(path.join(hist, n)));
  return file;
}

/**
 * Скачать заявку в локальную папку: draft.json, anketa.json, sections.json, photos.json (+ meta, admin, proof — для сводки)
 * и фото в photos/<роль>/<файл> (как в ZIP «Всё для вёрстки»). Фото с тем же размером не качаются повторно.
 *
 * Локальный draft.json не затирается, если его правили руками (отличается от того, что скачали в прошлый раз —
 * снимок хеша в .fetched-draft.sha) и он отличается от серверного. С force — серверный, локальный в draft-history/.
 * Возвращает { draft: 'new'|'same'|'updated'|'kept-local'|'none', photos: {got, skipped, missing}, warnings: [] }.
 */
async function fetchOrder(store, id, dir, opts = {}) {
  if (!ID_RE.test(id)) throw new Error(`неверный номер заявки: ${id}`);
  const res = { draft: 'none', photos: { got: 0, skipped: 0, missing: 0 }, warnings: [] };
  fs.mkdirSync(dir, { recursive: true });

  const metaText = await store.read(id + '/meta.json');
  if (!metaText) throw new Error(`заявка ${id} не найдена на хостинге`);

  for (const name of ['meta.json', 'anketa.json', 'sections.json', 'photos.json', 'admin.json', 'proof.json', 'questions.json']) {
    const t = await store.read(`${id}/${name}`);
    if (t !== null) fs.writeFileSync(path.join(dir, name), t);
  }

  const serverDraft = await store.read(id + '/draft.json');
  const localFile = path.join(dir, 'draft.json');
  const shaFile = path.join(dir, '.fetched-draft.sha');
  if (serverDraft !== null) {
    const serverSha = sha(serverDraft);
    if (!fs.existsSync(localFile)) {
      fs.writeFileSync(localFile, serverDraft);
      res.draft = 'new';
    } else {
      const localText = fs.readFileSync(localFile, 'utf8');
      const fetchedSha = fs.existsSync(shaFile) ? fs.readFileSync(shaFile, 'utf8').trim() : null;
      if (sha(localText) === serverSha) {
        res.draft = 'same';
      } else if (opts.force || sha(localText) === fetchedSha) {
        // локально не правили (или просили заменить) — берём серверный; правленый локальный сохраняем
        if (sha(localText) !== fetchedSha) {
          res.warnings.push('локальный draft.json заменён серверным; прежний — ' + path.relative(ROOT, backupDraft(dir, localText)));
        }
        fs.writeFileSync(localFile, serverDraft);
        res.draft = 'updated';
      } else {
        res.draft = 'kept-local';
        res.warnings.push('локальный draft.json правили, он отличается от серверного — не трогаю. Заменить на серверный: --refresh; отправить свой на хостинг: magazine-order.js push-draft ' + id);
      }
    }
    if (res.draft !== 'kept-local') fs.writeFileSync(shaFile, serverSha);
  } else {
    res.warnings.push('на хостинге ещё нет черновика (draft.json) — сначала «Собрать черновик (ИИ)» или magazine-order.js draft ' + id);
  }

  const photos = JSON.parse(fs.readFileSync(path.join(dir, 'photos.json'), 'utf8') || '[]');
  for (const p of Array.isArray(photos) ? photos : []) {
    const base = path.basename(String(p.file || ''));
    if (!base) continue;
    const role = /^[a-z]+$/.test(String(p.role || '')) ? p.role : 'other';
    const localPhoto = path.join(dir, 'photos', role, base);
    const remote = await store.stat(`${id}/photos/${base}`);
    if (!remote) { res.photos.missing++; res.warnings.push(`нет фото на хостинге: ${base}`); continue; }
    if (fs.existsSync(localPhoto) && fs.statSync(localPhoto).size === remote.size) { res.photos.skipped++; continue; }
    fs.mkdirSync(path.dirname(localPhoto), { recursive: true });
    await store.get(`${id}/photos/${base}`, localPhoto);
    res.photos.got++;
  }
  return res;
}

function printFetch(res) {
  const d = { new: 'скачан', same: 'совпадает с серверным', updated: 'обновлён с сервера', 'kept-local': 'оставлен локальный (правленый)', none: 'нет на хостинге' }[res.draft];
  console.log(`Черновик: ${d}. Фото: скачано ${res.photos.got}, уже было ${res.photos.skipped}${res.photos.missing ? ', нет на хостинге ' + res.photos.missing : ''}.`);
  res.warnings.forEach((w) => console.warn('[предупр.] ' + w));
}

module.exports = { REMOTE_BASE, ORDERS_DIR, ID_RE, openStore, readJson, writeJson, fetchOrder, printFetch, orderDir, backupDraft, sha, stamp };
