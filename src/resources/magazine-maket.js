// «Макет по ссылке» именного журнала (imennoy-zhurnal-maket.html#<id>.<ключ>). ТЗ — docs/magazine-spec.md, раздел 5, п. 5.
// Картинки полос с водяным знаком кладёт tools/magazine-proof.js; сервер — magazine.php: proof_info (версии и ответы),
// proof_img (картинка — только POST с ключом, отдаётся blob'ом), proof_answer (согласовать / правки к полосам и общие).
// Клиент отвечает только на последнюю версию и один раз; прошлые версии — для просмотра.
(function () {
    var app = document.getElementById('mzm-app');
    if (!app) return;

    var m = /^#?(\d{8}-\d{6}-[a-f0-9]{6})\.([a-f0-9]{32})$/.exec(location.hash || '');
    var ID = m ? m[1] : '';
    var KEY = m ? m[2] : '';
    var INFO = null;
    var shown = 0; // номер показанной версии
    var urls = [];
    var comments = {}; // правки к полосам последней версии: { "6": "текст" }
    var general = '';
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
            el('h1', { class: 'mza-h1', text: 'Макет журнала' }),
            el('p', { class: 'mza-error', text: text }),
            el('p', { class: 'mza-note' }, ['Позвоните нам: ', el('a', { href: 'tel:+78007079540', text: '8 800 707-95-40' }), '.'])
        ]);
    }

    function post(fields) {
        var fd = new FormData();
        fd.append('id', ID);
        fd.append('key', KEY);
        Object.keys(fields).forEach(function (k) { fd.append(k, fields[k]); });
        return fetch('magazine.php', { method: 'POST', body: fd });
    }

    function postJson(fields) {
        return post(fields).then(function (r) { return r.json(); })
            .catch(function () { return { ok: false, error: 'Нет связи с сервером. Проверьте интернет и повторите.' }; });
    }

    function fmtDate(iso) {
        var d = new Date(iso);
        return isNaN(d) ? '' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    }

    function pagesLabel(p) {
        return p.pages.length > 1 ? 'Стр. ' + p.pages[0] + '–' + p.pages[1] : p.pages[0] === 1 ? 'Обложка' : 'Стр. ' + p.pages[0];
    }

    function lastVer() { return INFO.versions[INFO.versions.length - 1]; }

    // Картинки — по одной, чтобы на слабом интернете первые полосы появились сразу
    function loadImages(ver, frames) {
        urls.forEach(function (u) { URL.revokeObjectURL(u); });
        urls = [];
        var token = {};
        loadImages.token = token;
        frames.reduce(function (chain, f) {
            return chain.then(function () {
                if (loadImages.token !== token) return null;
                return post({ action: 'proof_img', v: String(ver.v), file: f.file })
                    .then(function (r) { if (!r.ok) throw new Error(); return r.blob(); })
                    .then(function (b) {
                        if (loadImages.token !== token) return;
                        var u = URL.createObjectURL(b);
                        urls.push(u);
                        f.img.src = u;
                    })
                    .catch(function () { f.img.alt = 'Не удалось загрузить страницу — обновите страницу браузера'; });
            });
        }, Promise.resolve());
    }

    function zoom(src, single) {
        var img = el('img', { src: src, alt: '', draggable: 'false' });
        var box = el('div', { class: 'mzm-zoom' + (single ? ' is-single' : ''), role: 'dialog', 'aria-label': 'Страница крупно. Нажмите, чтобы закрыть' }, [img]);
        function close() { box.remove(); document.removeEventListener('keydown', onKey); }
        function onKey(e) { if (e.key === 'Escape') close(); }
        box.addEventListener('click', close);
        box.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        document.addEventListener('keydown', onKey);
        document.body.appendChild(box);
    }

    function statusBox(ver, isLast) {
        var d = ver.decision;
        var rounds = INFO.versions.filter(function (x) { return x.decision && x.decision.type === 'changes'; }).length;
        if (d && d.type === 'approve') {
            return el('div', { class: 'mzm-status is-ok' }, [
                el('b', { text: 'Макет согласован ' + fmtDate(d.at) + '. ' }),
                'Спасибо! Готовим журнал к печати и свяжемся с вами, как договорились.'
            ]);
        }
        if (d && d.type === 'changes') {
            return el('div', { class: 'mzm-status' }, [
                el('b', { text: 'Правки отправлены ' + fmtDate(d.at) + '. ' }),
                isLast ? 'Редактор внесёт их и пришлёт исправленную версию по этой же ссылке.' : 'По ним сделана следующая версия.'
            ]);
        }
        if (!isLast) return el('div', { class: 'mzm-status', text: 'Это прошлая версия, только для просмотра.' });
        return el('div', { class: 'mzm-status' }, [
            'Посмотрите все страницы — нажмите на страницу, чтобы увеличить. Если нужно что-то поправить, нажмите «Правка» под ней и напишите, что изменить. Когда всё устраивает — «Согласовать макет» внизу. ',
            el('b', { text: rounds < INFO.roundsIncluded ? 'Два круга правок входят в цену' + (rounds ? ' (это ' + (rounds + 1) + '-й).' : '.') : 'Включённые в цену круги правок использованы — новые правки обсудим отдельно.' })
        ]);
    }

    function pageCard(ver, p, canEdit, frames) {
        var first = String(p.pages[0]);
        var img = el('img', { alt: pagesLabel(p) + ' — макет', draggable: 'false' });
        frames.push({ file: p.file, img: img });
        var frame = el('button', { type: 'button', class: 'mzm-page__frame', 'aria-label': pagesLabel(p) + ': увеличить', onclick: function () {
            if (img.src) zoom(img.src, p.pages.length === 1);
        } }, [img]);
        var box = el('figure', { class: 'mzm-page ' + (p.pages.length > 1 ? 'is-spread' : 'is-single') });
        var head = el('figcaption', { class: 'mzm-page__head' }, [el('span', { text: pagesLabel(p) })]);
        box.appendChild(head);
        box.appendChild(frame);

        var old = ver.decision && ver.decision.comments ? ver.decision.comments[first] || (p.pages[1] && ver.decision.comments[String(p.pages[1])]) : '';
        if (old) box.appendChild(el('p', { class: 'mzm-page__comment', text: 'Ваша правка: ' + old }));

        if (canEdit) {
            var area = el('textarea', { class: 'mza-input mza-textarea', rows: '3', maxlength: '1500', placeholder: 'Что поправить на этой странице: например, «во второй строке не Иваныч, а Иванович»', 'aria-label': 'Правка: ' + pagesLabel(p) });
            area.value = comments[first] || '';
            area.addEventListener('input', function () { comments[first] = area.value; });
            var wrap = el('div', { hidden: comments[first] ? null : 'hidden' }, [area]);
            var tg = el('button', { type: 'button', class: 'mza-linkbtn', text: comments[first] ? 'Правка' : '+ Правка', onclick: function () {
                wrap.hidden = !wrap.hidden;
                if (!wrap.hidden) area.focus();
            } });
            head.appendChild(tg);
            box.appendChild(wrap);
        }
        return box;
    }

    function draw() {
        var ver = INFO.versions[shown - 1];
        var isLast = shown === INFO.versions.length;
        var canEdit = isLast && !ver.decision && !busy;
        var frames = [];
        var err = el('p', { class: 'mza-error', role: 'alert' });
        var nodes = [
            el('p', { class: 'mza-kick', text: 'Именной журнал · макет на согласование' }),
            el('h1', { class: 'mza-h1', text: 'Журнал «' + INFO.heroName + '»' }),
            INFO.versions.length > 1 ? el('div', { class: 'mzm-versions' }, INFO.versions.map(function (x) {
                return el('button', {
                    type: 'button', class: 'mzm-ver' + (x.v === shown ? ' is-active' : ''), 'aria-pressed': x.v === shown ? 'true' : 'false',
                    text: 'Версия ' + x.v + ' · ' + fmtDate(x.created), onclick: function () { shown = x.v; draw(); }
                });
            })) : el('p', { class: 'mza-note', text: 'Версия 1 от ' + fmtDate(ver.created) + ' · ' + INFO.pagesTotal + ' страниц' }),
            statusBox(ver, isLast),
            el('div', { class: 'mzm-pages' }, ver.pages.map(function (p) { return pageCard(ver, p, canEdit, frames); }))
        ];
        if (ver.decision && ver.decision.general) {
            nodes.push(el('p', { class: 'mzm-page__comment', text: 'Общие правки: ' + ver.decision.general }));
        }
        if (canEdit) {
            var gen = el('textarea', { class: 'mza-input mza-textarea', rows: '4', maxlength: '3000', placeholder: 'Общие пожелания: что поправить во всём журнале, если есть', 'aria-label': 'Общие правки' });
            gen.value = general;
            gen.addEventListener('input', function () { general = gen.value; });
            var sendBtn = btn('Отправить правки', 'mza-btn--ghost', function () { answer('changes', err); });
            var okBtn = btn('Согласовать макет', 'mza-btn--primary', function () { answer('approve', err); });
            nodes.push(
                el('h2', { class: 'mza-h2', text: 'Ваше решение' }),
                gen,
                el('p', { class: 'mza-note', text: 'Проверьте имена, даты и подписи к фото: после согласования журнал уходит в печать, и исправить его уже нельзя.' }),
                err,
                el('div', { class: 'mza-actions' }, [sendBtn, okBtn])
            );
        }
        render([el('div', { class: 'mzm' }, nodes)]);
        loadImages(ver, frames);
    }

    function answer(type, err) {
        if (busy) return;
        var list = {};
        Object.keys(comments).forEach(function (k) { if ((comments[k] || '').trim()) list[k] = comments[k].trim(); });
        var any = Object.keys(list).length || general.trim();
        err.textContent = '';
        if (type === 'changes' && !any) {
            err.textContent = 'Напишите, что поправить: нажмите «+ Правка» у нужной страницы или заполните общее поле.';
            return;
        }
        if (type === 'approve') {
            var q = any
                ? 'Вы написали правки, но выбрали «Согласовать». Согласовать макет и передать правки редактору как пожелания?'
                : 'Согласовать макет? После этого журнал уходит в печать, исправить его будет нельзя.';
            if (!window.confirm(q)) return;
        }
        busy = true;
        Array.prototype.forEach.call(app.querySelectorAll('.mza-actions .mza-btn'), function (b) { b.disabled = true; });
        err.textContent = '';
        postJson({ action: 'proof_answer', v: String(lastVer().v), type: type, general: general.trim(), comments: JSON.stringify(list) }).then(function (r) {
            busy = false;
            if (!r.ok) {
                Array.prototype.forEach.call(app.querySelectorAll('.mza-actions .mza-btn'), function (b) { b.disabled = false; });
                err.textContent = r.error || 'Не удалось отправить. Повторите.';
                return;
            }
            comments = {};
            general = '';
            start();
            window.scrollTo(0, 0);
        });
    }

    function start() {
        postJson({ action: 'proof_info' }).then(function (r) {
            if (!r.ok) { fatal(r.error || 'Не удалось открыть макет.'); return; }
            INFO = r;
            shown = INFO.versions.length;
            draw();
        });
    }

    // Защита от простого копирования: правая кнопка, перетаскивание картинок. Скриншот запретить нельзя — для этого водяной знак.
    app.addEventListener('contextmenu', function (e) { if (e.target.tagName !== 'TEXTAREA') e.preventDefault(); });
    app.addEventListener('dragstart', function (e) { e.preventDefault(); });
    app.addEventListener('input', function () {
        var e = app.querySelector('.mza-error[role=alert]');
        if (e) e.textContent = '';
    });

    if (!ID) {
        fatal('Ссылка неполная. Откройте её из сообщения целиком — она заканчивается длинным набором букв и цифр после знака #.');
        return;
    }
    start();
})();
