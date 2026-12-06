// Догрузка фото к отправленной заявке «Именной журнал» (imennoy-zhurnal-foto.html#<id>.<ключ>).
// Ссылку заказчик получает на экране «Готово» анкеты и письмом; в админке она есть в карточке заявки.
// Сервер — magazine.php: more_info (герой, сколько фото по ролям, вопросы редактора) → more_photo (по одному) → more_done (письмо Владимиру);
// ответы на вопросы редактора — more_answers (письмо Владимиру).
// Фото уменьшаются в браузере, как в анкете (magazine-anketa.js, processPhoto), и живут только в памяти страницы.
(function () {
    var app = document.getElementById('mzf-app');
    if (!app) return;

    var DATA = null;
    var INFO = null; // { heroName, counts: {роль: n}, later: [роли], left, questions: [{id, text, answer}] }
    var ITEMS = []; // выбранные, ещё не отправленные: { id, role, blob, url, small, srcMax, caption, sent }
    var m = /^#?(\d{8}-\d{6}-[a-f0-9]{6})\.([a-f0-9]{32})$/.exec(location.hash || '');
    var ID = m ? m[1] : '';
    var KEY = m ? m[2] : '';
    var busy = false;

    function el(tag, attrs, children) {
        var n = document.createElement(tag);
        Object.keys(attrs || {}).forEach(function (k) {
            var v = attrs[k];
            if (v === null || v === undefined || v === false) return;
            if (k === 'text') n.textContent = v;
            else if (k === 'onclick') n.addEventListener('click', v);
            else n.setAttribute(k, v);
        });
        (children || []).forEach(function (c) {
            if (c === null || c === undefined) return;
            n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        });
        return n;
    }

    function btn(text, cls, onclick) {
        return el('button', { type: 'button', class: 'mza-btn ' + cls, text: text, onclick: onclick });
    }

    function render(nodes) {
        while (app.firstChild) app.removeChild(app.firstChild);
        nodes.forEach(function (n) { if (n) app.appendChild(n); });
    }

    function fatal(text) {
        render([
            el('h1', { class: 'mza-h1', text: 'Ваш журнал' }),
            el('p', { class: 'mza-error', text: text }),
            el('p', { class: 'mza-note' }, ['Позвоните нам: ', el('a', { href: 'tel:+78007079540', text: '8 800 707-95-40' }), ' — поможем.'])
        ]);
    }

    function post(fd) {
        fd.append('id', ID);
        fd.append('key', KEY);
        return fetch('magazine.php', { method: 'POST', body: fd })
            .then(function (r) { return r.json(); })
            .catch(function () { return { ok: false, net: true, error: 'Нет связи с сервером. Проверьте интернет и повторите.' }; });
    }

    function postRetry(make, n) {
        n = n || 1;
        return post(make()).then(function (r) {
            if (!r.ok && n < 3) return new Promise(function (res) { setTimeout(res, 1500 * n); }).then(function () { return postRetry(make, n + 1); });
            return r;
        });
    }

    // ---------- обработка фото (как в анкете) ----------
    function loadBitmap(file) {
        function viaImg() {
            return new Promise(function (resolve, reject) {
                var u = URL.createObjectURL(file);
                var im = new Image();
                im.onload = function () { URL.revokeObjectURL(u); resolve(im); };
                im.onerror = function () { URL.revokeObjectURL(u); reject(new Error('bad')); };
                im.src = u;
            });
        }
        if (window.createImageBitmap) {
            return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(viaImg);
        }
        return viaImg();
    }

    function processPhoto(file, role) {
        var name = (file.name || '').toLowerCase();
        if (/heic|heif/.test(file.type) || /\.(heic|heif)$/.test(name)) {
            return Promise.reject(new Error('«' + file.name + '»: формат HEIC не поддерживается. Сохраните фото как JPEG и добавьте снова.'));
        }
        if (!/^image\/(jpeg|png|webp)$/.test(file.type) && !/\.(jpe?g|png|webp)$/.test(name)) {
            return Promise.reject(new Error('«' + file.name + '»: подходят только JPEG, PNG и WebP.'));
        }
        return loadBitmap(file).then(function (bmp) {
            var w = bmp.width || bmp.naturalWidth;
            var h = bmp.height || bmp.naturalHeight;
            var k = Math.min(1, (DATA.limits.photoMaxSidePx || 3500) / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * k));
            var ch = Math.max(1, Math.round(h * k));
            var canvas = document.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, cw, ch);
            ctx.drawImage(bmp, 0, 0, cw, ch);
            if (bmp.close) bmp.close();
            return new Promise(function (resolve, reject) {
                canvas.toBlob(function (blob) {
                    if (!blob) { reject(new Error('Не удалось обработать «' + file.name + '».')); return; }
                    resolve({ blob: blob, srcMax: Math.max(w, h), small: Math.max(w, h) < (role.minPx || 1500) });
                }, 'image/jpeg', 0.9);
            });
        }, function () {
            throw new Error('Не удалось открыть «' + file.name + '». Возможно, файл повреждён.');
        });
    }

    // ---------- экран ----------
    function pending() { return ITEMS.filter(function (p) { return !p.sent; }); }
    function roleItems(roleId) { return pending().filter(function (p) { return p.role === roleId; }); }

    function rolePanel(role) {
        var box = el('section', { class: 'mza-role', id: 'mza-role-' + role.id });
        var status = el('p', { class: 'mza-role__status', 'aria-live': 'polite' });
        var input = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: 'multiple', class: 'mza-file', 'aria-label': 'Выбрать фото: ' + role.title });

        function draw() {
            while (box.firstChild) box.removeChild(box.firstChild);
            var have = INFO.counts[role.id] || 0;
            var list = roleItems(role.id);
            var later = INFO.later.indexOf(role.id) >= 0 && !have;
            box.className = 'mza-role' + (list.length ? ' is-done' : later ? ' is-later' : '');
            box.appendChild(el('div', { class: 'mza-role__head' }, [
                el('h3', { class: 'mza-role__title', text: role.title }),
                el('span', { class: 'mza-role__count', text: (have ? 'уже у нас: ' + have : later ? 'вы обещали прислать' : 'пока нет') + (list.length ? ' · новых: ' + list.length : '') })
            ]));
            box.appendChild(el('p', { class: 'mza-hint', text: role.hint + '. Для печати — от ' + role.minPx + ' px по длинной стороне.' }));
            if (list.length) {
                var grid = el('div', { class: 'mza-photos' });
                list.forEach(function (p, i) {
                    var cap = el('input', { type: 'text', class: 'mza-input mza-photo__cap', maxlength: '200', placeholder: 'Кто, где, когда', 'aria-label': 'Подпись к фото ' + (i + 1) });
                    cap.value = p.caption;
                    cap.addEventListener('input', function () { p.caption = cap.value; });
                    grid.appendChild(el('figure', { class: 'mza-photo' }, [
                        el('span', { class: 'mza-photo__frame' }, [el('img', { src: p.url, alt: 'Новое фото ' + (i + 1) + ': ' + role.title })]),
                        p.small ? el('p', { class: 'mza-photo__warn', text: 'Маленькое фото (' + p.srcMax + ' px) — в печати может быть нечётким' }) : null,
                        cap,
                        el('div', { class: 'mza-photo__actions' }, [
                            el('button', {
                                type: 'button', class: 'mza-linkbtn mza-linkbtn--danger', text: 'Убрать', onclick: function () {
                                    if (busy) return;
                                    URL.revokeObjectURL(p.url);
                                    ITEMS = ITEMS.filter(function (x) { return x !== p; });
                                    draw();
                                    updateSend();
                                }
                            })
                        ])
                    ]));
                });
                box.appendChild(grid);
            }
            var add = btn(list.length ? '+ Добавить ещё' : 'Выбрать фото', list.length ? 'mza-btn--ghost mza-btn--small' : 'mza-btn--primary mza-btn--small', function () { input.click(); });
            add.disabled = busy || pending().length >= INFO.left;
            box.appendChild(el('div', { class: 'mza-actions mza-actions--tight' }, [add, input]));
            box.appendChild(status);
        }

        input.addEventListener('change', function () {
            var files = Array.prototype.slice.call(input.files || []);
            input.value = '';
            if (!files.length) return;
            var room = INFO.left - pending().length;
            var queue = files.slice(0, Math.max(0, room));
            var errors = [];
            if (files.length > queue.length) errors.push('Добавлено ' + queue.length + ' из ' + files.length + ': больше в заявку не поместится. Остальное пришлите в мессенджере.');
            var done = 0;
            queue.reduce(function (chain, file) {
                return chain.then(function () {
                    status.textContent = 'Обрабатываем фото ' + (++done) + ' из ' + queue.length + '…';
                    return processPhoto(file, role).then(function (r) {
                        ITEMS.push({ role: role.id, blob: r.blob, url: URL.createObjectURL(r.blob), small: r.small, srcMax: r.srcMax, caption: '', sent: false });
                    }, function (e) { errors.push(e.message); });
                });
            }, Promise.resolve()).then(function () {
                draw();
                updateSend();
                status.textContent = errors.join(' ');
                status.classList.toggle('is-error', errors.length > 0);
            });
        });

        box.redraw = draw;
        draw();
        return box;
    }

    var panels = [];
    var sendBtn = null;
    var progress = null;
    var err = null;

    function updateSend() {
        var n = pending().length;
        sendBtn.disabled = busy || !n;
        sendBtn.textContent = n ? 'Отправить фото (' + n + ')' : 'Отправить фото';
    }

    // ---------- вопросы редактора ----------
    var answerFields = {}; // id вопроса → textarea
    var qStatus = null;

    function questionsBlock() {
        answerFields = {};
        var list = INFO.questions || [];
        if (!list.length) return null;
        var open = list.filter(function (q) { return !q.answer; }).length;
        qStatus = el('p', { class: 'mza-note', 'aria-live': 'polite' });
        var cards = list.map(function (q, i) {
            var ta = el('textarea', { class: 'mza-textarea', rows: '3', maxlength: '1500', id: 'mzf-q-' + i, placeholder: 'Ваш ответ' });
            ta.value = q.answer || '';
            answerFields[q.id] = ta;
            return el('section', { class: 'mza-role' + (q.answer ? ' is-done' : '') }, [
                el('label', { class: 'mza-role__title', for: 'mzf-q-' + i, text: q.text }),
                ta,
                q.answer ? el('p', { class: 'mza-hint', text: 'Вы уже ответили — можно поправить и отправить снова.' }) : null
            ]);
        });
        var send = btn('Отправить ответы', 'mza-btn--primary', function () { sendAnswers(send); });
        return el('div', { class: 'mza-questions' }, [
            el('h2', { class: 'mza-h2', text: 'Вопросы редактора (' + list.length + ')' }),
            el('p', { class: 'mza-lead', text: open ? 'Редактор уточняет детали, чтобы в журнале всё было верно. Ответьте коротко, своими словами. Если не знаете — оставьте поле пустым.' : 'Спасибо, на все вопросы ответы есть. Если что-то хотите поправить — измените и отправьте снова.' }),
            el('div', { class: 'mza-roles' }, cards),
            qStatus,
            el('div', { class: 'mza-actions' }, [send])
        ]);
    }

    function sendAnswers(button) {
        var out = {};
        var n = 0;
        Object.keys(answerFields).forEach(function (id) {
            var v = answerFields[id].value.trim();
            if (v) { out[id] = v; n++; }
        });
        if (!n) {
            qStatus.textContent = 'Напишите ответ хотя бы на один вопрос.';
            qStatus.className = 'mza-error';
            return;
        }
        button.disabled = true;
        qStatus.className = 'mza-note';
        qStatus.textContent = 'Отправляем…';
        postRetry(function () {
            var fd = new FormData();
            fd.append('action', 'more_answers');
            fd.append('answers', JSON.stringify(out));
            return fd;
        }).then(function (r) {
            button.disabled = false;
            if (!r.ok) {
                qStatus.className = 'mza-error';
                qStatus.textContent = (r.error || 'Не удалось отправить.') + ' Ответы остались в полях — нажмите «Отправить ответы» ещё раз.';
                return;
            }
            INFO.questions = r.questions || INFO.questions;
            qStatus.className = 'mza-note';
            qStatus.textContent = r.saved ? 'Спасибо! Ответы отправлены редактору (' + r.saved + ').' : 'Новых ответов нет — всё уже у редактора.';
        });
    }

    function screenMain() {
        panels = DATA.photoRoles.map(rolePanel);
        sendBtn = btn('Отправить фото', 'mza-btn--primary', send);
        progress = el('p', { class: 'mza-note', 'aria-live': 'polite' });
        err = el('p', { class: 'mza-error', role: 'alert' });
        var total = Object.keys(INFO.counts).reduce(function (s, k) { return s + INFO.counts[k]; }, 0);
        render([
            el('p', { class: 'mza-kick', text: 'Именной журнал' }),
            el('h1', { class: 'mza-h1', text: 'Ваш журнал: ' + INFO.heroName }),
            questionsBlock(),
            el('h2', { class: 'mza-h2', text: 'Догрузить фото' }),
            el('p', { class: 'mza-lead', text: 'Анкета уже у редактора' + (total ? ', фото в заявке: ' + total : '') + '. Добавьте новые снимки в подходящие рубрики, подпишите их и нажмите «Отправить фото». Заполнять анкету заново не нужно.' }),
            INFO.left ? null : el('p', { class: 'mza-warn', text: 'В заявке уже предельное число фото. Остальное пришлите в мессенджере или позвоните нам.' }),
            el('div', { class: 'mza-roles' }, panels),
            err,
            progress,
            el('div', { class: 'mza-actions' }, [sendBtn])
        ]);
        updateSend();
    }

    function setBusy(on) {
        busy = on;
        panels.forEach(function (p) { p.redraw(); });
        updateSend();
    }

    function send() {
        var list = pending();
        if (!list.length || busy) return;
        err.textContent = '';
        setBusy(true);
        var i = 0;
        function next() {
            if (i >= list.length) return Promise.resolve({ ok: true });
            var p = list[i];
            progress.textContent = 'Загружаем фото ' + (i + 1) + ' из ' + list.length + '…';
            return postRetry(function () {
                var fd = new FormData();
                fd.append('action', 'more_photo');
                fd.append('role', p.role);
                fd.append('caption', p.caption.trim());
                fd.append('photo', p.blob, 'photo.jpg');
                return fd;
            }).then(function (r) {
                if (!r.ok) return r;
                p.sent = true;
                INFO.counts[p.role] = (INFO.counts[p.role] || 0) + 1;
                INFO.left = Math.max(0, INFO.left - 1);
                i++;
                return next();
            });
        }
        next().then(function (r) {
            if (i > 0) {
                // письмо Владимиру — и после частичной загрузки, чтобы дошедшие фото не потерялись из виду
                var fd = new FormData();
                fd.append('action', 'more_done');
                return post(fd).then(function () { return r; });
            }
            return r;
        }).then(function (r) {
            ITEMS.filter(function (p) { return p.sent; }).forEach(function (p) { URL.revokeObjectURL(p.url); });
            ITEMS = pending();
            var sentNow = i;
            setBusy(false);
            if (r.ok) {
                progress.textContent = '';
                screenDone(sentNow);
            } else {
                progress.textContent = sentNow ? 'Отправлено ' + sentNow + ' из ' + list.length + '.' : '';
                err.textContent = (r.error || 'Не удалось отправить.') + ' Неотправленные фото остались на странице — нажмите «Отправить фото» ещё раз.';
            }
        });
    }

    function screenDone(n) {
        render([
            el('p', { class: 'mza-kick', text: 'Готово' }),
            el('h1', { class: 'mza-h1', text: 'Спасибо! Фото у редактора' }),
            el('p', { class: 'mza-lead', text: 'Отправлено фото: ' + n + '. Редактор добавит их в журнал и, если нужно, свяжется с вами так, как вы просили.' }),
            el('p', { class: 'mza-note', text: 'Если найдёте ещё снимки — откройте эту же ссылку снова.' }),
            el('div', { class: 'mza-actions' }, [btn('Добавить ещё фото', 'mza-btn--ghost', screenMain)])
        ]);
    }

    // ---------- старт ----------
    if (!ID) {
        fatal('Ссылка неполная. Откройте её из письма целиком — она заканчивается длинным набором букв и цифр после знака #.');
        return;
    }
    var fd0 = new FormData();
    fd0.append('action', 'more_info');
    Promise.all([
        fetch('magazine-data.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
        post(fd0)
    ]).then(function (res) {
        DATA = res[0];
        if (!res[1].ok) { fatal(res[1].error || 'Не удалось открыть заявку.'); return; }
        INFO = res[1];
        INFO.later = INFO.later || [];
        INFO.questions = INFO.questions || [];
        screenMain();
    }).catch(function () {
        fatal('Не удалось загрузить страницу. Проверьте интернет и обновите её.');
    });
})();
