#!/usr/bin/env node
/**
 * Заливка отдельных файлов admin/ на хостинг по SFTP (admin/ не входит в npm run deploy).
 * Перед заливкой копирует прежние версии в /home/c112136/lazurprint.ru/tmp/admin-bak-<метка>/, после — php -l.
 * Новые файлы, от которых зависят другие (src/*.php), ставить в списке раньше тех, кто их подключает (bootstrap.php — последним).
 *
 *   node tools/admin-upload.js <метка> admin/src/a.php admin/public/b.php …
 *   пример метки: 20261206-magazine-fix
 * Креды — DEPLOY_SFTP_* из .env (читает сам). В Git Bash — с MSYS_NO_PATHCONV=1.
 */
require('dotenv').config({ quiet: true });
const { Client } = require('ssh2');
const path = require('path');
const [tag, ...files] = process.argv.slice(2);
const WWW = '/home/c112136/lazurprint.ru/www';
const BAK = '/home/c112136/lazurprint.ru/tmp/admin-bak-' + tag;
const q = (s) => "'" + s.replace(/'/g, "'\''") + "'";
const c = new Client();
function exec(cmd) {
  return new Promise((res, rej) => c.exec(cmd, (e, st) => {
    if (e) return rej(e);
    let out = '';
    st.on('data', (d) => { out += d; }).stderr.on('data', (d) => { out += d; });
    st.on('close', (code) => res({ code, out }));
  }));
}
c.on('ready', async () => {
  try {
    const cp = files.map((f) => `if [ -f ${q(WWW + '/' + f)} ]; then mkdir -p ${q(path.posix.dirname(BAK + '/' + f))} && cp -p ${q(WWW + '/' + f)} ${q(BAK + '/' + f)}; fi`).join(' && ');
    let r = await exec(`mkdir -p ${q(BAK)} && ${cp} && find ${q(BAK)} -type f | wc -l`);
    console.log('копия прежних:', r.out.trim(), 'файлов в', BAK);
    if (r.code !== 0) throw new Error(r.out);
    const sftp = await new Promise((res, rej) => c.sftp((e, s) => (e ? rej(e) : res(s))));
    for (const f of files) {
      await new Promise((res, rej) => sftp.fastPut(f, WWW + '/' + f, (e) => (e ? rej(e) : res())));
      console.log('залит', f);
    }
    const php = files.filter((f) => f.endsWith('.php')).map((f) => `php -l ${q(WWW + '/' + f)}`).join('; ');
    r = await exec(php);
    console.log(r.out.trim());
  } catch (e) { console.error('ОШИБКА', e.message); process.exitCode = 1; }
  c.end();
}).connect({ host: process.env.DEPLOY_SFTP_HOST, port: Number(process.env.DEPLOY_SFTP_PORT || 22), username: process.env.DEPLOY_SFTP_USER, password: process.env.DEPLOY_SFTP_PASSWORD, readyTimeout: 15000 });
